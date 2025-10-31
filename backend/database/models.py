from sqlalchemy import Column, Integer, String, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from backend.database.database import Base
from datetime import datetime,timezone

# -------------------------
# User
# -------------------------
class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    name = Column(String, index=True, nullable=False)

    habits = relationship("Habit", back_populates="user", cascade="all, delete-orphan")
    groups = relationship("GroupMember", back_populates="user", cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")
    group_logs = relationship("GroupHabitLog", back_populates="user", cascade="all, delete-orphan")

# -------------------------
# Habit
# -------------------------
class Habit(Base):
    __tablename__ = "habits"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    unit = Column(String, nullable=False)  # time / count
    target = Column(Integer, nullable=False)

    user = relationship("User", back_populates="habits")
    logs = relationship("HabitLog", back_populates="habit", cascade="all, delete-orphan")

# -------------------------
# HabitLog
# -------------------------
class HabitLog(Base):
    __tablename__ = "habit_logs"
    id = Column(Integer, primary_key=True, index=True)
    habit_id = Column(Integer, ForeignKey("habits.id"), nullable=False)
    date = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    value = Column(Integer, nullable=False)

    habit = relationship("Habit", back_populates="logs")

# -------------------------
# Group
# -------------------------
class Group(Base):
    __tablename__ = "groups"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)
    code = Column(String, unique=True, nullable=False)  # קוד הצטרפות
    admin_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    habit = relationship("GroupHabit", uselist=False, back_populates="group", cascade="all, delete-orphan")

    members = relationship("GroupMember", back_populates="group", cascade="all, delete-orphan")
    habit_logs = relationship("GroupHabitLog", back_populates="group", cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="group", cascade="all, delete-orphan")
    admin = relationship("User")  # מאפשר גישה לאובייקט המשתמש המנהל

# -------------------------
# GroupMember
# -------------------------
class GroupMember(Base):
    __tablename__ = "group_members"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    group_id = Column(Integer, ForeignKey("groups.id"), nullable=False)

    user = relationship("User", back_populates="groups")
    group = relationship("Group", back_populates="members")

# -------------------------
# GroupHabit – הרגל קבוצתי
# -------------------------
class GroupHabit(Base):
    __tablename__ = "group_habits"
    id = Column(Integer, primary_key=True, index=True)
    group_id = Column(Integer, ForeignKey("groups.id"), unique=True, nullable=False)
    name = Column(String, nullable=False)
    unit = Column(String, nullable=False)  # time / count
    target = Column(Integer, nullable=False)

    group = relationship("Group", back_populates="habit")
    logs = relationship("GroupHabitLog", back_populates="habit", cascade="all, delete-orphan")

# -------------------------
# GroupHabitLog
# -------------------------
class GroupHabitLog(Base):
    __tablename__ = "group_habit_logs"
    id = Column(Integer, primary_key=True, index=True)
    group_id = Column(Integer, ForeignKey("groups.id"), nullable=False)
    group_habit_id = Column(Integer, ForeignKey("group_habits.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    value = Column(Integer, nullable=False)
    date = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    group = relationship("Group", back_populates="habit_logs")
    habit = relationship("GroupHabit", back_populates="logs")
    user = relationship("User", back_populates="group_logs")

# -------------------------
# Notification
# -------------------------
class Notification(Base):
    __tablename__ = "notifications"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    group_id = Column(Integer, ForeignKey("groups.id"), nullable=True)
    message = Column(String, nullable=False)
    date = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    type = Column(String, nullable=False)  # daily_reminder / weekly_summary / group_message

    user = relationship("User", back_populates="notifications")
    group = relationship("Group", back_populates="notifications")
