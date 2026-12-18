from typing import List, Optional, Union
from pydantic import BaseModel, Field, field_validator, model_validator
from backend.config import DEPARTMENTS, TASK_PRIORITIES, TASK_STATUSES


class EmployeeCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=120)
    role: str = Field(..., min_length=2, max_length=100)
    department: str = Field(...)
    weekly_hours: float = Field(40.0, gt=0, le=80)
    estimated_capacity: float = Field(40.0, gt=0, le=80)
    status: str = Field("Active", max_length=30)

    @field_validator("department")
    @classmethod
    def validate_department(cls, v: str) -> str:
        if v not in DEPARTMENTS:
            raise ValueError(f"Department must be one of: {', '.join(DEPARTMENTS)}")
        return v


class EmployeeUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=100)
    email: Optional[str] = Field(None, min_length=5, max_length=120)
    role: Optional[str] = Field(None, min_length=2, max_length=100)
    department: Optional[str] = None
    weekly_hours: Optional[float] = Field(None, gt=0, le=80)
    estimated_capacity: Optional[float] = Field(None, gt=0, le=80)
    status: Optional[str] = Field(None, max_length=30)

    @field_validator("department")
    @classmethod
    def validate_department(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v not in DEPARTMENTS:
            raise ValueError(f"Department must be one of: {', '.join(DEPARTMENTS)}")
        return v


class TaskCreate(BaseModel):
    employee_id: int = Field(..., gt=0)
    title: str = Field(..., min_length=2, max_length=180)
    description: str = Field("", max_length=500)
    estimated_hours: float = Field(..., gt=0, le=60)
    status: str = Field("pending")
    priority: str = Field("Medium")
    due_date: str = Field(..., min_length=8, max_length=20)

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: str) -> str:
        if v not in TASK_STATUSES:
            raise ValueError(f"Status must be one of: {', '.join(TASK_STATUSES)}")
        return v

    @field_validator("priority")
    @classmethod
    def validate_priority(cls, v: str) -> str:
        if v not in TASK_PRIORITIES:
            raise ValueError(f"Priority must be one of: {', '.join(TASK_PRIORITIES)}")
        return v


class TaskUpdate(BaseModel):
    employee_id: Optional[int] = Field(None, gt=0)
    title: Optional[str] = Field(None, min_length=2, max_length=180)
    description: Optional[str] = Field(None, max_length=500)
    estimated_hours: Optional[float] = Field(None, gt=0, le=60)
    status: Optional[str] = None
    priority: Optional[str] = None
    due_date: Optional[str] = Field(None, min_length=8, max_length=20)

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v not in TASK_STATUSES:
            raise ValueError(f"Status must be one of: {', '.join(TASK_STATUSES)}")
        return v

    @field_validator("priority")
    @classmethod
    def validate_priority(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v not in TASK_PRIORITIES:
            raise ValueError(f"Priority must be one of: {', '.join(TASK_PRIORITIES)}")
        return v


class InsightGenerateRequest(BaseModel):
    department: Optional[str] = None
    focus: Optional[str] = Field(None, max_length=400)


class RootCauseRequest(BaseModel):
    department_id: Optional[Union[int, str]] = None
    department: Optional[str] = None

    @model_validator(mode="after")
    def validate_department_target(self):
        if self.department_id is None and (self.department is None or not self.department.strip()):
            raise ValueError("Either department_id or department must be provided.")
        return self


class SettingsUpdate(BaseModel):
    low_threshold: float = Field(70.0, ge=30, le=85)
    moderate_threshold: float = Field(90.0, ge=60, le=105)
    high_threshold: float = Field(110.0, ge=85, le=150)
    default_weekly_capacity: float = Field(40.0, ge=20, le=60)
    imbalance_std_threshold: float = Field(20.0, ge=5, le=50)
