"""Profile-image storage. Supabase credentials are used on the server only."""
import os
import re
from urllib.parse import quote, urlsplit
import httpx

_IMAGE_NAME = re.compile(r'^(avatars|covers)/[A-Za-z0-9_-]+\.(jpg|jpeg|png|gif|webp)$')


def remote_storage():
    return os.getenv('STORAGE_BACKEND', 'local').lower() == 'supabase'


def storage_config():
    url = os.getenv('SUPABASE_URL', '').strip().rstrip('/')
    key = (os.getenv('SUPABASE_SECRET_KEY', '') or os.getenv('SUPABASE_SERVICE_ROLE_KEY', '')).strip()
    bucket = os.getenv('SUPABASE_STORAGE_BUCKET', 'plainsight-profile-images').strip()
    parsed = urlsplit(url)
    if parsed.scheme != 'https' or not parsed.netloc or parsed.path or parsed.query or parsed.fragment or parsed.username:
        raise RuntimeError('Set SUPABASE_URL to the HTTPS project URL.')
    if not key or key.startswith(('sb_publishable_', 'your-', 'paste-')):
        raise RuntimeError('Set a server-only Supabase secret key; publishable/anon keys cannot upload images.')
    if not re.fullmatch(r'[a-z0-9][a-z0-9._-]{0,62}', bucket):
        raise RuntimeError('SUPABASE_STORAGE_BUCKET must be a valid bucket ID.')
    return url, key, bucket


def headers_for(key):
    # New sb_secret keys are not JWTs. Legacy service_role JWTs need Bearer auth.
    result = {'apikey': key}
    if not key.startswith('sb_secret_'):
        result['Authorization'] = f'Bearer {key}'
    return result


def safe_image_name(name):
    return isinstance(name, str) and _IMAGE_NAME.fullmatch(name) is not None


def public_image_url(name):
    if not safe_image_name(name):
        raise ValueError('Invalid profile image name')
    url, _, bucket = storage_config()
    return f'{url}/storage/v1/object/public/{quote(bucket, safe="")}/{quote(name, safe="/")}'


def upload_image(name, content, content_type):
    if not safe_image_name(name):
        raise ValueError('Invalid profile image name')
    url, key, bucket = storage_config()
    headers = {**headers_for(key), 'Content-Type': content_type, 'x-upsert': 'false', 'Cache-Control': 'max-age=3600'}
    with httpx.Client(timeout=30) as client:
        result = client.post(f'{url}/storage/v1/object/{quote(bucket, safe="")}/{quote(name, safe="/")}', content=content, headers=headers)
    if not result.is_success:
        raise RuntimeError('Supabase image upload failed; check the bucket and server secret key.')


def remove_images(names):
    names = [name for name in names if safe_image_name(name)]
    if not names:
        return
    url, key, bucket = storage_config()
    with httpx.Client(timeout=20) as client:
        result = client.request('DELETE', f'{url}/storage/v1/object/{quote(bucket, safe="")}', headers=headers_for(key), json={'prefixes': names})
    if not result.is_success:
        raise RuntimeError('Supabase image cleanup failed.')


def verify_remote_storage():
    url, key, bucket = storage_config()
    try:
        with httpx.Client(timeout=15) as client:
            result = client.get(f'{url}/storage/v1/bucket/{quote(bucket, safe="")}', headers=headers_for(key))
        if not result.is_success:
            raise RuntimeError('Storage bucket could not be checked. Verify the bucket ID and Supabase server key.')
        data = result.json()
    except (httpx.RequestError, ValueError):
        raise RuntimeError('Could not connect to Supabase Storage.') from None
    if data.get('public') is not True:
        raise RuntimeError('The profile-image bucket must be public. Contract documents are never stored in this bucket.')
    limit = data.get('file_size_limit')
    if limit is not None and int(limit) < 5 * 1024 * 1024:
        raise RuntimeError('Set the profile-image bucket upload limit to at least 5 MB.')
