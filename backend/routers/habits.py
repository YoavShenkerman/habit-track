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
def create_habit(habit: schemas.HabitCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
	existing = db.query(Habit).filter(Habit.user_id == current_user.id,
	                                  Habit.name == habit.name).first()
	if existing:
		raise HTTPException(status_code=400, detail="Habit with this name already exists")

	if habit.unit not in ["time", "count"]:
		raise HTTPException(status_code=400, detail="Unit must be 'time' or 'count'")

	if habit.target <= 0:
		raise HTTPException(status_code=400, detail="Target must be positive")

	new_habit = Habit(**habit.model_dump(), user_id=current_user.id)
	db.add(new_habit)
	db.commit()
	db.refresh(new_habit)
	return new_habit

#Get all habits of certain user
@router.get("/", response_model=list[schemas.HabitOut])
def get_habit(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
	habits = (db.query(Habit).filter(Habit.user_id == current_user.id)
	          .order_by(Habit.created_at.desc()).all())
	return habits

# Get specific habit by id (only for the current user)
@router.get("/{habit_id}", response_model=schemas.HabitOut)
def get_habit_by_id(
    habit_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
	habit = db.query(Habit).filter(Habit.id == habit_id, Habit.user_id == current_user.id).first()
	if not habit:
		raise HTTPException(status_code=404, detail="Habit not found")
	return habit


#Delete certain habit
@router.delete("/{habit_id}")
def delete_habit(habit_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
	habit = db.query(Habit).filter(Habit.id == habit_id, Habit.user_id == current_user.id).first()
	if not habit:
		raise HTTPException(status_code=404, detail="Habit not found")

	db.delete(habit)
	db.commit()
	return {"message": "Habit deleted successfully"}


#Update certain habit
@router.put("/{habit_id}", response_model=schemas.HabitOut)
def update_habit(habit_id: int,
                 habit_update: schemas.HabitUpdate,
                 db: Session = Depends(get_db),
                 current_user=Depends(get_current_user)
                 ):
	habit = db.query(Habit).filter(Habit.id == habit_id, Habit.user_id == current_user.id).first()
	if not habit:
		raise HTTPException(status_code=404, detail="Habit not found")

	for key, value in habit_update.model_dump().items():
		if value is not None:
			if key == "name":
				existing = db.query(Habit).filter(Habit.user_id == current_user.id,
				                                  Habit.name == value,
				                                  Habit.id != habit.id).first()
				if existing:
					raise HTTPException(status_code=400, detail="Habit with this name already exists")
			if key == "unit" and value not in ["time", "count"]:
				raise HTTPException(status_code=400, detail="Unit must be 'time' or 'count'")
			if key == "target" and value <= 0:
				raise HTTPException(status_code=400, detail="Target must be positive")
			setattr(habit, key, value)

	db.commit()
	db.refresh(habit)
	return habit
