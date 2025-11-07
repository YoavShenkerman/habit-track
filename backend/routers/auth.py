import redis
from datetime import timedelta, datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..schemas import auth as schemas
from ..database.database import get_db
from ..database.models import User
from passlib.context import CryptContext
from ..utils import jwt as jwt_utils
from ..utils.mail import fm, MessageSchema
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi_mail import MessageType


router = APIRouter(
	prefix="/auth",
	tags=["auth"]
)

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer = HTTPBearer()

r = redis.Redis(host="localhost", port=6379, db=0, decode_responses=True)

def get_password_hash(password):
	return pwd_context.hash(password)

def verify_password(plain_password, hashed_password):
	return pwd_context.verify(plain_password, hashed_password)

@router.post("/register", response_model=schemas.UserOut)
async def register(user: schemas.UserCreate, db: Session = Depends(get_db)):
	db_user = db.query(User).filter(User.email == user.email).first()
	if db_user:
		raise HTTPException(
			status_code=400,
			detail="Email already registered",
		)
	hashed_password = get_password_hash(user.password)
	new_user = User(email=user.email, hashed_password=hashed_password, name=user.name)
	db.add(new_user)
	db.commit()
	db.refresh(new_user)
	"""
	verification_token = jwt_utils.create_access_token({"user.id": new_user.id})
	verify_link = f"http://localhost:8000/auth/verify?token={verification_token}"

	message = MessageSchema(
		subject="Verify your email - Habit Tracker",
		recipients=[new_user.email],
		body=f"Welcome {new_user.name}!\nPlease verify your email by clicking this link:\n{verify_link}",
		subtype=MessageType.plain
	)

	await fm.send_message(message)
	"""
	return new_user


@router.get("/verify")
def verify_email(token: str, db: Session = Depends(get_db)):
	payload = jwt_utils.decode_access_token(token)
	if payload is None or "user_id" not in payload:
		raise HTTPException(status_code=400, detail="Invalid or expired token")

	user = db.query(User).filter(User.id == payload["user_id"]).first()
	if not user:
		raise HTTPException(status_code=404, detail="User not found")

	if user.is_verified:
		return {"message" : "Email already verified"}

	user.is_verified = True
	db.commit()

	return {"message" : "Email verified successfully"}


@router.post("/resend-verification")
async def resend_verification(email: str, db: Session = Depends(get_db)):
	user = db.query(User).filter(User.email == email).first()
	if not user:
		raise HTTPException(status_code=404, detail="User not found")

	if user.is_verified:
		return {"message": "Email already verified"}

	verification_token = jwt_utils.create_access_token({"user_id": user.id})

	verify_link = f"http://localhost:8000/auth/verify?token={verification_token}"

	message = MessageSchema(
		subject="Verify your email - Habit Tracker",
		recipients=[user.email],
		body=f"Hi {user.name},\nClick to verify your email:\n{verify_link}",
		subtype=MessageType.plain
	)

	await fm.send_message(message)
	return {"message": "Verification email resent successfully"}


@router.post("/login")
def login(user: schemas.UserLogin, db: Session = Depends(get_db)):
	db_user = db.query(User).filter(User.email == user.email).first()
	if not db_user or not verify_password(user.password, db_user.hashed_password):
		raise HTTPException(status_code=401, detail="Incorrect email or password")

	#if not db_user.is_verified:
	#	raise HTTPException(status_code=403, detail="Email not verified. Please check your email")
	exp = datetime.now(timezone.utc) + timedelta(days = 30)
	access_token = jwt_utils.create_access_token({"user_id" : db_user.id, "exp": exp})

	r.setex(f"access:{access_token}", timedelta(days=30), db_user.id)

	return {"access_token": access_token,
	        "token_type": "bearer"}

@router.post("/logout")
def logout(credentials: HTTPAuthorizationCredentials = Depends(bearer)):
	token = credentials.credentials
	deleted_access = r.delete(f"access:{token}")

	if not deleted_access:
		raise HTTPException(status_code=400, detail="Token not found or already invalidated")

	return {"message": "Logged out successfully"}

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(bearer), db: Session = Depends(get_db)):
	token = credentials.credentials
	user_id = r.get(f"access:{token}")
	if not user_id:
		raise HTTPException(status_code=401, detail="Token expired or invalidated")

	payload = jwt_utils.decode_access_token(token)
	if payload is None or "user_id" not in payload:
		raise HTTPException(status_code=401, detail="Invalid authentication credentials")

	user = db.query(User).filter(User.id == payload["user_id"]).first()
	if user is None:
		raise HTTPException(status_code=404, detail="User not found")
	return user
