from datetime import datetime
from typing import Annotated
from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator

Username = Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True, pattern=r'^[a-z0-9_]{3,30}$', min_length=3, max_length=30)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Role = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]
Company = Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)]


class EmailModel(BaseModel):
    @field_validator('username', mode='before', check_fields=False)
    @classmethod
    def normalize_username(cls, value):
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator('email', mode='before', check_fields=False)
    @classmethod
    def normalize_email(cls, value):
        return value.strip().lower() if isinstance(value, str) else value


class PasswordModel(BaseModel):
    password: str = Field(min_length=8, max_length=72)

    @field_validator('password')
    @classmethod
    def validate_password(cls, value):
        if len(value.encode('utf-8')) > 72:
            raise ValueError('Password must be at most 72 UTF-8 bytes')
        return value


class RegisterRequest(EmailModel, PasswordModel):
    first_name: Name
    last_name: Name
    username: Username
    email: EmailStr = Field(max_length=255)
    role: Role = 'Individual'
    company: Company = ''


class LoginRequest(EmailModel):
    # Keep the existing API key for compatibility with email-only clients.
    email: str = Field(min_length=1, max_length=255)
    password: str = Field(min_length=1, max_length=1024)


class ProfileUpdate(EmailModel):
    first_name: Name | None = None
    last_name: Name | None = None
    username: Username | None = None
    email: EmailStr | None = Field(default=None, max_length=255)
    role: Role | None = None
    company: Company | None = None

    @field_validator('first_name', 'last_name', 'username', 'email', 'role')
    @classmethod
    def reject_explicit_null(cls, value):
        if value is None:
            raise ValueError('This field cannot be null')
        return value


class AdminUserUpdate(ProfileUpdate):
    is_admin: bool = False


class PasswordUpdate(PasswordModel):
    current_password: str = Field(min_length=1, max_length=1024)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    first_name: str | None
    last_name: str | None
    username: str | None
    email: str
    role: str | None
    company: str | None
    avatar: str | None
    cover: str | None
    is_admin: bool
    created_at: datetime | None
