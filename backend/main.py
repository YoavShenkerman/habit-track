from fastapi import FastAPI
from backend.routers import auth, habits, groups, habit_logs, group_habit_logs

app = FastAPI()


app.include_router(auth.router)
app.include_router(habits.router)
app.include_router(groups.router)
app.include_router(habit_logs.router)
app.include_router(group_habit_logs.router)


