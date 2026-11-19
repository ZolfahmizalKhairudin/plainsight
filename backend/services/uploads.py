import io
import logging
import uuid
import warnings
from fastapi import HTTPException
from config import UPLOAD_DIR
from services.storage import remote_storage, remove_images, upload_image

logger = logging.getLogger(__name__)


def delete_user_images(*names):
    if remote_storage():
        try:
            remove_images(names)
        except Exception:
            # A cleanup failure must not undo a committed profile/account update.
            logger.warning('Could not remove an obsolete profile image from storage')
        return
    for name in names:
        if not name:
            continue
        path = (UPLOAD_DIR / name).resolve()
        if not path.is_relative_to(UPLOAD_DIR.resolve()) or not path.is_file():
            continue
        try:
            path.unlink()
        except OSError:
            logger.warning('Could not remove an obsolete profile image')


def store_image(content, kind):
    if kind not in ('avatars', 'covers'):
        raise ValueError('Unsupported image kind')
    limit = (2 if kind == 'avatars' else 5) * 1024 * 1024
    if len(content) > limit:
        raise HTTPException(413, f'Image must be {limit // (1024 * 1024)} MB or smaller')
    from PIL import Image  # loaded only when an image is uploaded

    try:
        with warnings.catch_warnings():
            warnings.simplefilter('error', Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(content)) as image:
                extension = {'JPEG': 'jpg', 'PNG': 'png', 'GIF': 'gif', 'WEBP': 'webp'}.get(image.format)
                if not extension:
                    raise ValueError('Unsupported image')
                image.verify()
    except Exception:
        raise HTTPException(422, 'Upload a valid JPG, PNG, GIF or WebP image') from None
    name = f'{kind}/{uuid.uuid4().hex}.{extension}'
    try:
        if remote_storage():
            mime = {'jpg':'image/jpeg', 'png':'image/png', 'gif':'image/gif', 'webp':'image/webp'}[extension]
            upload_image(name, content, mime)
        else:
            path = UPLOAD_DIR / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content)
    except Exception:
        raise HTTPException(502, 'Could not save the profile image. Please try again or check storage configuration.') from None
    return name
