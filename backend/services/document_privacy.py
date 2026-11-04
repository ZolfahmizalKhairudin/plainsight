"""Administration never grants access to private document content."""
from fastapi import Depends, HTTPException
from auth import get_admin_user


def deny_document_admin(admin=Depends(get_admin_user)):
    raise HTTPException(403, 'Documents and drafts are private to their owner.')
