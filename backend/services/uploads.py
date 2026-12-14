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


# Saved sizes match the browser's crop output for still images; GIFs are never scaled up.
SAVED_SIZE = {'avatars': (300, 300), 'covers': (1200, 400)}


def crop_gif(content, crop, kind):
    """Crop every frame of an animated GIF to the box chosen in the editor ("x,y,width,height" in image pixels)."""
    from PIL import Image, ImageSequence

    try:
        x, y, width, height = (int(part) for part in crop.split(','))
    except ValueError:
        raise HTTPException(422, 'The crop could not be read. Adjust the image and try again.') from None
    with Image.open(io.BytesIO(content)) as image:
        if image.format != 'GIF':
            return content
        if x < 0 or y < 0 or width < 1 or height < 1 or x + width > image.width or y + height > image.height:
            raise HTTPException(422, 'The crop must stay inside the image.')
        if image.n_frames > 500:
            raise HTTPException(422, 'This GIF has too many frames to crop. Choose a shorter one.')
        limit = SAVED_SIZE[kind]
        size = (width, height) if width <= limit[0] else limit
        frames, durations = [], []
        for frame in ImageSequence.Iterator(image):
            durations.append(frame.info.get('duration', 100))
            frames.append(frame.convert('RGBA').crop((x, y, x + width, y + height)).resize(size, Image.LANCZOS))
        output = io.BytesIO()
        frames[0].save(output, 'GIF', save_all=True, append_images=frames[1:], duration=durations,
                       loop=image.info.get('loop', 0), disposal=2, optimize=False)
    return output.getvalue()


def store_image(content, kind, crop=None):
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
    if crop is not None and extension == 'gif':
        content = crop_gif(content, crop, kind)
        if len(content) > limit:
            raise HTTPException(413, f'The cropped GIF is larger than {limit // (1024 * 1024)} MB. Zoom in or choose a smaller GIF.')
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
        raise HTTPException(502, 'Couldn’t save your profile picture. Please try again.') from None
    return name
