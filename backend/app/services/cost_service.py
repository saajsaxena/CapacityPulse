"""Cost calculations. All money maths lives here — the AI never calculates costs.

Formula:  cost = hourly_rate x hours_per_day x working_days
          working_days = round(duration_months x WORKING_DAYS_PER_MONTH)
"""
from app.core.config import settings


def working_days(duration_months: float, days_per_month: int | None = None) -> int:
    days_per_month = days_per_month or settings.WORKING_DAYS_PER_MONTH
    return max(1, round(float(duration_months) * days_per_month))


def individual_cost(hourly_rate: float, hours_per_day: float, days: int) -> float:
    return round(float(hourly_rate) * float(hours_per_day) * int(days), 2)


def team_cost_summary(member_costs: list[float], budget: float | None) -> dict:
    total = round(sum(member_costs), 2)
    if budget is None:
        return {"total_cost": total, "budget": None, "budget_remaining": None, "budget_exceeded_by": None, "within_budget": None}
    remaining = round(budget - total, 2)
    return {
        "total_cost": total,
        "budget": budget,
        "budget_remaining": max(remaining, 0.0),
        "budget_exceeded_by": abs(remaining) if remaining < 0 else 0.0,
        "within_budget": remaining >= 0,
    }


def cost_assumptions(duration_months: float, hours_per_day: float, team_size: int) -> list[str]:
    days = working_days(duration_months)
    return [
        f"Working days = duration ({duration_months:g} month(s)) x {settings.WORKING_DAYS_PER_MONTH} working days per month = {days} days.",
        f"Cost per freelancer = hourly rate x {hours_per_day:g} hours per day x {days} days.",
        f"Team cost = sum of the {team_size} freelancer cost(s). Taxes, platform fees and overtime are not included.",
        "All amounts are in Indian rupees (INR) and are calculated by the backend, not by the AI model.",
    ]
