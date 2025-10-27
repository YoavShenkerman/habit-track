from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..schemas import habits as schemas
from ..database.database import get_db
from ..database.models import Habit, User
from ..routers.auth import get_current_user

router = APIRouter(
	prefix="/habits",
	tags=["habits"]
)

#Create new habit
@router.post("/", response_model=schemas.HabitOut)
def create_habit( habit: schemas.HabitCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
	new_habit = Habit(**habit.model_dump(), user_id=current_user.id)
	db.add(new_habit)
	db.commit()
	db.refresh(new_habit)
	return new_habit

#Get all habits of certain user
@router.get("/", response_model=list[schemas.HabitOut])
def get_habit(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
	habits = db.query(Habit).filter(Habit.user_id == current_user.id).all()
	return habits