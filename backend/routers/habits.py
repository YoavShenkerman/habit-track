import os
from datetime import datetime, timezone, timedelta, date
import json
import redis
from google import genai
from fastapi import APIRouter, Depends, HTTPException
from dotenv import load_dotenv
from sqlalchemy.orm import Session
from ..schemas import habits as schemas
from ..database.database import get_db
from ..database.models import Habit, User, HabitLog
from ..routers.auth import get_current_user

router = APIRouter(
	prefix="/habits",
	tags=["habits"]
)

dotenv_path = os.path.join(os.path.dirname(__file__), ".env")
load_dotenv(dotenv_path)
client = genai.Client()

REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")
r = redis.from_url(REDIS_URL, decode_responses=True)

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

	if habit.frequency_per_week < 1 or habit.frequency_per_week > 7:
		raise HTTPException(status_code=400, detail="Frequency must be between 1 and 7")

	new_habit = Habit(**habit.model_dump(), user_id=current_user.id)
	db.add(new_habit)
	db.commit()
	db.refresh(new_habit)
	return new_habit

#Get all habits of certain user
@router.get("/", response_model=list[schemas.HabitOut])
def get_my_habits(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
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
			if key == "frequency_per_week" and (value < 1 or value > 7):
				raise HTTPException(status_code=400, detail="Frequency must be between 1 and 7")
			setattr(habit, key, value)

	db.commit()
	db.refresh(habit)
	return habit


# Get weekly AI summary
@router.get("/{habit_id}/weekly_summary")
def get_weekly_summary(habit_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
	redis_key = f"weekly_summary:{current_user.id}:{habit_id}"

	cached_summary = r.get(redis_key)
	if cached_summary:
		return {"cached": True, **json.loads(cached_summary)}

	habit = db.query(Habit).filter(
		Habit.id == habit_id,
		Habit.user_id == current_user.id
	).first()
	if not habit:
		raise HTTPException(status_code=404, detail="Habit not found")

	now = datetime.now(timezone.utc)
	days_to_sunday = (now.weekday() + 1) % 7
	week_start = (now - timedelta(days=days_to_sunday)).replace(hour=0, minute=0, second=0, microsecond=0)
	week_end = week_start + timedelta(days=6, hours=23, minutes=59, seconds=59)
	
	logs = db.query(HabitLog).filter(
		HabitLog.habit_id == habit_id,
		HabitLog.date >= week_start,
		HabitLog.date <= week_end
	).order_by(HabitLog.date.asc()).all()
	
	if logs:
		values = [log.value for log in logs]
		avg_val = sum(values) / len(values)
		success_days = sum(1 for v in values if v >= habit.target)
		log_days = sum(1 for v in values)
		log_rate = log_days / habit.frequency_per_week
		success_rate = success_days / len(values)

	else:
		values = []
		avg_val = 0
		success_days = 0
		log_days = 0
		log_rate = 0
		success_rate = 0


	logs_text = "\n".join([f"{log.date.date()}: {log.value}" for log in logs])
	prompt = f"""
	Habit: {habit.name}
	User: {current_user.name}
	Unit: {habit.unit}
	Target: {habit.target}
	Logs this week:
	{logs_text}

	Summary statistics:
	- Average value: {avg_val:.2f}
	- Success days this week: {success_days}
	- Success rate: {success_rate:.2%}
	- Log days this week: {log_days}
	- Log rate: {log_rate:.2%}


	Please provide a concise, friendly summary for {current_user.name} and include actionable recommendations. 
	Specifically, advise whether the user should:
	- Continue the habit as is
	- Increase frequency, duration, or amount
	- Decrease frequency, duration, or amount
	
	using the actual numbers and translating the unit to human-readable form:
	- 'time' = minutes
	- 'count' = repetitions
	
	Base your suggestions on the log rate, success rate, and weekly log values.
	
	**Do not use placeholders like [Habit Name] or [number], write the real values.**
	"""

	try:
		response = client.models.generate_content(
			model="gemini-2.5-flash-lite",
			contents = prompt
		)
		ai_summary = response.text

		while "**" in ai_summary:
			ai_summary = ai_summary.replace("**","")
		while "\n\n" in ai_summary:
			ai_summary = ai_summary.replace("\n\n","\n")
	except Exception as e:
		raise HTTPException(status_code=500, detail=f"Gemini API error: {e}")

	result = {
		"habit_id": habit.id,
		"habit_name": habit.name,
		"unit": habit.unit,
		"target": habit.target,
		"logs": [{"date": log.date, "value": log.value} for log in logs],
		"values": values,
		"avg_value": avg_val,
		"success_days": success_days,
		"success_rate": success_rate,
		"ai_summary": ai_summary
	}

	r.setex(redis_key, timedelta(hours=24), json.dumps(result, default=str))

	return {"cached": False, **result}


# Get aggregated stats for a habit (for graphs)
@router.get("/{habit_id}/stats")
def get_habit_stats(habit_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
	habit = db.query(Habit).filter(Habit.id == habit_id, Habit.user_id == current_user.id).first()
	if not habit:
		raise HTTPException(status_code=404, detail="Habit not found")

	logs = db.query(HabitLog).filter(HabitLog.habit_id == habit_id).order_by(HabitLog.date.asc()).all()
	if not logs:
		return {"habit_id": habit.id, "weekly_stats": []}

	# Calculate success rate over time (per week)
	data = {}
	for log in logs:
		days_since_sunday = (log.date.weekday() + 1) % 7
		week_start = (log.date - timedelta(days=days_since_sunday)).replace(hour=0, minute=0, second=0, microsecond=0)
		key = week_start.date()
		if key not in data:
			data[key] = []
		data[key].append(log.value)

	weekly_stats = []

	for week, vals in data.items():
		total_logs = len(vals)
		success_count = sum(1 for v in vals if v >= habit.target)
		success_rate = success_count / total_logs if total_logs > 0 else 0
		weekly_stats.append({
			"week": week,
			"avg_value": sum(vals) / total_logs,
			"success_days": success_count,
			"total_logs": total_logs,
			"success_rate": success_rate
		})

	return {"habit_id": habit.id, "weekly_stats": weekly_stats}

