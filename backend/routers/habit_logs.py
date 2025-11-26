from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, cast, Date
from sqlalchemy.orm import Session
from ..schemas import habit_logs as schemas
from ..database.database import get_db
from ..database.models import Habit, User, HabitLog
from ..routers.auth import get_current_user
from zoneinfo import ZoneInfo

router = APIRouter(
    prefix="/habit_logs",
    tags=["habit_logs"]
)

# Create daily log (in case there's already a log - update it)
@router.post("/", response_model=schemas.HabitLogOut)
def create_log(habit_log: schemas.HabitLogCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
	habit = db.query(Habit).filter(
		Habit.id == habit_log.habit_id,
		Habit.user_id == current_user.id
	).first()
	if not habit:
		raise HTTPException(status_code=404, detail="Habit not found")

	if habit_log.value <= 0:
		raise HTTPException(status_code=400, detail="Value must be positive")

	log_datetime = habit_log.date or datetime.now(timezone.utc)

	if log_datetime.tzinfo is None:
		log_datetime = log_datetime.replace(tzinfo=timezone.utc)

	if log_datetime > datetime.now(timezone.utc):
		raise HTTPException(status_code=400, detail="Cannot create log in the future")

	israel_tz = ZoneInfo("Asia/Jerusalem")
	log_datetime_israel = log_datetime.astimezone(israel_tz)


	target_date = log_datetime_israel.date()

	start_of_day_il = datetime.combine(target_date, datetime.min.time()).replace(tzinfo=israel_tz)
	end_of_day_il = datetime.combine(target_date, datetime.max.time()).replace(tzinfo=israel_tz)

	search_start_utc = start_of_day_il.astimezone(timezone.utc)
	search_end_utc = end_of_day_il.astimezone(timezone.utc)

	existing_log = db.query(HabitLog).filter(
		HabitLog.habit_id == habit.id,
		HabitLog.date >= search_start_utc,
		HabitLog.date <= search_end_utc
	).first()

	if existing_log:
		existing_log.value = habit_log.value
		db.commit()
		db.refresh(existing_log)
		return existing_log
	else:
		new_log = HabitLog(habit_id=habit.id, value=habit_log.value, date=log_datetime)
		db.add(new_log)
		db.commit()
		db.refresh(new_log)
		db.refresh(habit)
		return new_log

# Get all logs for a habit
@router.get("/{habit_id}", response_model=list[schemas.HabitLogOut])
def get_habit_logs(habit_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
	habit_logs = (db.query(HabitLog)
	              .join(Habit)
	              .filter(HabitLog.habit_id == habit_id,
	                      Habit.user_id == current_user.id)
	              .order_by(HabitLog.date.asc())
	              .all()
	              )

	return habit_logs


# Update an existing log
@router.put("/{habit_log_id}", response_model=schemas.HabitLogOut)
def update_log(habit_log_id: int,
               habit_log_update: schemas.HabitLogUpdate,
               db: Session = Depends(get_db),
               current_user=Depends(get_current_user)):
	habit_log = (db.query(HabitLog)
	             .join(Habit)
	             .filter(HabitLog.id == habit_log_id, Habit.user_id == current_user.id)
	             .first())
	if not habit_log:
		raise HTTPException(status_code=404, detail="HabitLog not found")

	for key, value in habit_log_update.model_dump().items():
		if value is not None:
			if key == "value" and value <= 0:
				raise HTTPException(status_code=400, detail="Value must be positive")
			setattr(habit_log, key, value)

	db.commit()
	db.refresh(habit_log)
	return habit_log

# Delete a log
@router.delete("/{habit_log_id}")
def delete_log(habit_log_id: int,
               db: Session = Depends(get_db),
               current_user=Depends(get_current_user)):
	habit_log = (db.query(HabitLog)
	             .join(Habit)
	             .filter(HabitLog.id == habit_log_id, Habit.user_id == current_user.id)
	             .first())
	if not habit_log:
		raise HTTPException(status_code=404, detail="HabitLog not found")

	habit = habit_log.habit
	now = datetime.now(timezone.utc)
	days_to_sunday = (now.weekday() + 1) % 7
	week_start = (now - timedelta(days=days_to_sunday)).replace(hour=0, minute=0, second=0, microsecond=0)
	two_weeks_ago = week_start - timedelta(days=7)

	db.delete(habit_log)
	db.commit()

	db.commit()

	return {"message": "HabitLog deleted successfully"}

