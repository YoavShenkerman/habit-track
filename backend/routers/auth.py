import redis
from datetime import timedelta, datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Form
from sqlalchemy.orm import Session
from fastapi.responses import HTMLResponse
from ..schemas import auth as schemas
from ..database.database import get_db
from ..database.models import User
from passlib.context import CryptContext
from ..utils import jwt as jwt_utils
from ..utils.mail import fm, MessageSchema
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi_mail import MessageType
from dotenv import load_dotenv
import os

router = APIRouter(
	prefix="/auth",
	tags=["auth"]
)

dotenv_path = os.path.join(os.path.dirname(__file__), ".env")
load_dotenv(dotenv_path)
API_URL = os.getenv("API_URL")

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer = HTTPBearer()

REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")
r = redis.from_url(REDIS_URL, decode_responses=True)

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

	verification_token = jwt_utils.create_access_token({"user_id": new_user.id})
	verify_link = f"{API_URL}/auth/verify?token={verification_token}"

	message = MessageSchema(
		subject="Verify your email - Habit Tracker",
		recipients=[new_user.email],
		body=f"Welcome {new_user.name}!\nPlease verify your email by clicking this link:\n{verify_link}",
		subtype=MessageType.plain
	)

	await fm.send_message(message)

	return new_user


@router.get("/verify", response_class=HTMLResponse)
def verify_email(token: str, db: Session = Depends(get_db)):
	def get_html_response(title, message, is_success):
		color = "#4CAF50" if is_success else "#F44336"
		icon = "✅" if is_success else "❌"

		html_content = f"""
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>{title}</title>
            <style>
                body {{
                    font-family: Arial, sans-serif;
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    min-height: 100vh;
                    background: #f4f4f9;
                    margin: 0;
                    padding: 20px;
                    text-align: center;
                }}
                .container {{
                    background: white;
                    padding: 40px;
                    border-radius: 12px;
                    box-shadow: 0 4px 20px rgba(0,0,0,0.1);
                    width: 100%;
                    max-width: 400px;
                }}
                h1 {{ margin-bottom: 10px; color: #333; }}
                p {{ font-size: 18px; color: #666; margin-bottom: 30px; }}
                .icon {{ font-size: 60px; margin-bottom: 20px; display: block; }}
                .btn {{
                    display: inline-block;
                    padding: 12px 24px;
                    background-color: {color};
                    color: white;
                    text-decoration: none;
                    border-radius: 8px;
                    font-weight: bold;
                    transition: opacity 0.3s;
                }}
                .btn:hover {{ opacity: 0.9; }}
            </style>
        </head>
        <body>
            <div class="container">
                <span class="icon">{icon}</span>
                <h1 style="color: {color}">{title}</h1>
                <p>{message}</p>
                </div>
        </body>
        </html>
        """
		return HTMLResponse(content=html_content)

	payload = jwt_utils.decode_access_token(token)
	if payload is None or "user_id" not in payload:
		return get_html_response("Verification Failed", "The link is invalid or has expired.", False)

	user = db.query(User).filter(User.id == payload["user_id"]).first()
	if not user:
		return get_html_response("User Not Found", "We could not find a user associated with this link.", False)

	if user.is_verified:
		return get_html_response("Already Verified", "Your email is already verified. You can log in.", True)

	user.is_verified = True
	db.commit()

	return get_html_response("Email Verified!", "Thank you for verifying your email. You can now log in.", True)


@router.post("/resend-verification")
async def resend_verification(data: schemas.ForgotPasswordRequest, db: Session = Depends(get_db)):
	email = data.email
	user = db.query(User).filter(User.email == email).first()
	if not user:
		raise HTTPException(status_code=404, detail="User not found")

	if user.is_verified:
		return {"message": "Email already verified"}

	verification_token = jwt_utils.create_access_token({"user_id": user.id})

	verify_link = f"{API_URL}/auth/verify?token={verification_token}"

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

	if not db_user.is_verified:
		raise HTTPException(status_code=403, detail="Email not verified. Please check your email")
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


@router.post("/forgot-password")
async def forgot_password(data: schemas.ForgotPasswordRequest, db: Session = Depends(get_db)):
	email = data.email
	user = db.query(User).filter(User.email == email).first()
	if not user:
		raise HTTPException(status_code=404, detail="User not found")

	reset_token = jwt_utils.create_access_token({"user_id": user.id})
	reset_link = f"{API_URL}/auth/reset-password?token={reset_token}"

	message = MessageSchema(
		subject="Reset your password - Habit Tracker",
		recipients=[user.email],
		body=f"Hi {user.name},\nClick to reset your password:\n{reset_link}",
		subtype=MessageType.plain
	)

	await fm.send_message(message)
	return {"message": "Password reset email sent"}


@router.get("/reset-password", response_class=HTMLResponse)
def reset_password_form(token: str):
	html_content = f"""
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Reset Password</title>
        <style>
            body {{
                font-family: Arial, sans-serif;
                display: flex;
                justify-content: center;
                align-items: center;
                min-height: 100vh;
                background: #f4f4f9;
                margin: 0;
                padding: 10px;
            }}
            .container {{
                background: white;
                padding: 25px 30px;
                border-radius: 12px;
                box-shadow: 0 4px 20px rgba(0,0,0,0.1);
                width: 100%;
                max-width: 400px;
            }}
            h2 {{
                text-align: center;
                margin-bottom: 20px;
                color: #333;
            }}
            label {{
                display: block;
                margin-bottom: 10px;
                font-weight: bold;
                color: #555;
            }}
            input[type="password"] {{
                width: 100%;
                padding: 12px;
                margin-bottom: 20px;
                border-radius: 8px;
                border: 1px solid #ccc;
                font-size: 16px;
                box-sizing: border-box;
            }}
            button {{
                width: 100%;
                padding: 12px;
                background-color: #4CAF50;
                color: white;
                border: none;
                border-radius: 8px;
                font-size: 16px;
                cursor: pointer;
                transition: background 0.3s ease;
            }}
            button:hover {{
                background-color: #45a049;
            }}
            button:disabled {{
                background-color: #cccccc;
                cursor: not-allowed;
            }}
            .message {{
                text-align: center;
                margin-top: 15px;
                font-size: 15px;
            }}
            .success {{
                color: green;
            }}
            .error {{
                color: red;
            }}
        </style>
    </head>
    <body>
        <div class="container">
            <h2>Reset Your Password</h2>
            <form id="resetForm">
                <input type="hidden" name="token" value="{token}" />

                <label for="new_password">New Password</label>
                <input type="password" id="new_password" name="new_password" required />

                <label for="confirm_password">Confirm Password</label>
                <input type="password" id="confirm_password" name="confirm_password" required />

                <button type="submit" id="submitBtn">Reset Password</button>
            </form>
            <div id="message" class="message"></div>
        </div>

        <script>
            const form = document.getElementById('resetForm');
            const messageDiv = document.getElementById('message');
            const submitBtn = document.getElementById('submitBtn');

            form.addEventListener('submit', async (e) => {{
                e.preventDefault();
                messageDiv.textContent = '';

                // Get values
                const newPassword = document.getElementById('new_password').value;
                const confirmPassword = document.getElementById('confirm_password').value;

                // Validation: Check if passwords match
                if (newPassword !== confirmPassword) {{
                    messageDiv.className = 'message error';
                    messageDiv.textContent = 'Passwords do not match!';
                    return;
                }}

                // Disable button to prevent multiple submissions
                submitBtn.disabled = true;
                submitBtn.textContent = 'Processing...';

                const formData = new FormData(form);
                // We don't need to send confirm_password to the server, but FormData includes all inputs.
                // The server will just ignore the extra field if it's not looking for it.

                try {{
                    const response = await fetch('/auth/reset-password', {{
                        method: 'POST',
                        body: formData
                    }});

                    const text = await response.text();

                    if (response.ok) {{
                        messageDiv.className = 'message success';
                        messageDiv.innerHTML = 'Password reset successfully!<br>You can now close this window.';
                        // Hide the form so they can't submit again
                        form.style.display = 'none';
                    }} else {{
                        messageDiv.className = 'message error';
                        messageDiv.innerHTML = text || 'Something went wrong';
                        // Re-enable button on error so they can try again
                        submitBtn.disabled = false;
                        submitBtn.textContent = 'Reset Password';
                    }}
                }} catch (error) {{
                    messageDiv.className = 'message error';
                    messageDiv.textContent = 'Network error. Please try again.';
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Reset Password';
                }}
            }});
        </script>
    </body>
    </html>
    """
	return HTMLResponse(content=html_content)


@router.post("/reset-password")
def reset_password(token: str = Form(...), new_password: str = Form(...), db: Session = Depends(get_db)):
	payload = jwt_utils.decode_access_token(token)
	if payload is None or "user_id" not in payload:
		raise HTTPException(status_code=400, detail="Invalid or expired token")

	user = db.query(User).filter(User.id == payload["user_id"]).first()
	if not user:
		raise HTTPException(status_code=404, detail="User not found")

	user.hashed_password = get_password_hash(new_password)
	db.commit()

	return HTMLResponse("<h3>Password reset successfully!</h3>")


@router.get("/get_user_name")
def get_user_name(current_user=Depends(get_current_user)):
	return {"name": current_user.name}
