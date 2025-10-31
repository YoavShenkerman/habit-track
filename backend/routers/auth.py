from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..schemas import auth as schemas
from ..database.database import get_db
from ..database.models import User
from passlib.context import CryptContext
from ..utils import jwt as jwt_utils
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

router = APIRouter(
	prefix="/auth",
	tags=["auth"]
)

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer = HTTPBearer()

def get_password_hash(password):
	return pwd_context.hash(password)

def verify_password(plain_password, hashed_password):
	return pwd_context.verify(plain_password, hashed_password)

@router.post("/register", response_model=schemas.UserOut)
def register(user: schemas.UserCreate, db: Session = Depends(get_db)):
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
	return new_user

@router.post("/login")
def login(user: schemas.UserLogin, db: Session = Depends(get_db)):
	db_user = db.query(User).filter(User.email == user.email).first()
	if not db_user or not verify_password(user.password, db_user.hashed_password):
		raise HTTPException(status_code=401, detail="Incorrect email or password")
	token = jwt_utils.create_access_token({"user_id" : db_user.id})
	return {"access_token": token, "token_type": "bearer"}

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(bearer), db: Session = Depends(get_db)):
	token = credentials.credentials
	payload = jwt_utils.decode_access_token(token)
	if payload is None or "user_id" not in payload:
		raise HTTPException(status_code=401, detail="Invalid authentication credentials")
	user = db.query(User).filter(User.id == payload["user_id"]).first()
	if user is None:
		raise HTTPException(status_code=404, detail="User not found")
	return user
