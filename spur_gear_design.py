"""
ForgeAI — Spur Gear Design Engine (Standard Machine Design Procedure)
=====================================================================
Implements the 9-step Spur Gear Design sequence using Design Data Handbook
(DDH) tables and formulas (20 deg full-depth involute system, SI units).

Design Sequence:
    1. Material Selection (Table 12.7)
    2. Identify the Weakest Member (Pinion vs. Gear via sigma_d * y)
    3. Calculate Tangential Force (Ft) using Service Factor Cs (Table 12.8)
    4. Calculate Preliminary Module using Lewis Equation & Barth's Cv
    5. Select Standard Module from Preferred Series (Table 12.2)
    6. Check for Static Strength (Fs >= Ft)
    7. Check for Dynamic Load (Buckingham's Equation: Fs >= Fd)
    8. Check for Wear Load (Buckingham's Surface Durability: Fw >= Fd)
    9. Final Recommendation (Safe / Not Safe + Suggested Changes)

Designed for both standalone CLI execution and direct import into a web API
(FastAPI / Flask) or Streamlit application via `design_spur_gear()`.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
import math
from typing import Dict, List, Literal, Optional, Tuple


# =============================================================================
# HARDCODED DESIGN DATA HANDBOOK TABLES
# =============================================================================

@dataclass(frozen=True)
class GearMaterial:
    """Material properties from Table 12.7 + elastic modulus for C and K."""
    index: int
    name: str
    sigma_d_mpa: float  # Allowable static stress (MN/m^2 == MPa)
    bhn: int            # Brinell Hardness Number
    e_mpa: float        # Young's Modulus (MPa == N/mm^2)
    category: Literal["cast_iron", "steel", "bronze"]


# Table 12.7 - Allowable Static Stress sigma_d (MN/m^2) and BHN
TABLE_12_7_MATERIALS: Tuple[GearMaterial, ...] = (
    GearMaterial(1,  "Cast Iron Grade 20",                  47.1,  200, 103_000.0, "cast_iron"),
    GearMaterial(2,  "Cast Iron Grade 25",                  56.4,  220, 103_000.0, "cast_iron"),
    GearMaterial(3,  "Cast Iron Grade 35",                  56.4,  225, 103_000.0, "cast_iron"),
    GearMaterial(4,  "Cast Iron Grade 35 (Heat treated)",   78.5,  300, 103_000.0, "cast_iron"),
    GearMaterial(5,  "Cast steel 0.20%C untreated",        138.3,  180, 206_000.0, "steel"),
    GearMaterial(6,  "Cast steel 0.20%C heat treated",     193.2,  250, 206_000.0, "steel"),
    GearMaterial(7,  "Bronze",                              68.7,   80, 103_000.0, "bronze"),
    GearMaterial(8,  "Phosphor gear bronze",                82.4,  100, 103_000.0, "bronze"),
    GearMaterial(9,  "Manganese bronze",                   138.3,  100, 103_000.0, "bronze"),
    GearMaterial(10, "Aluminium bronze",                   152.0,  180, 103_000.0, "bronze"),
    GearMaterial(11, "Forged steel ~0.30%C untreated",     172.6,  150, 206_000.0, "steel"),
    GearMaterial(12, "Forged steel ~0.30%C heat treated",  220.0,  200, 206_000.0, "steel"),
    GearMaterial(13, "Steel C30 heat treated",             220.6,  300, 206_000.0, "steel"),
    GearMaterial(14, "Steel C40 untreated",                207.0,  150, 206_000.0, "steel"),
    GearMaterial(15, "Steel C45 untreated",                233.4,  200, 206_000.0, "steel"),
    GearMaterial(16, "Alloy steel case hardened",          345.2,  650, 206_000.0, "steel"),
    GearMaterial(17, "Cr-Ni Steel ~0.45%C heat treated",   462.0,  400, 206_000.0, "steel"),
    GearMaterial(18, "Cr-Va steel ~0.45%C heat treated",   516.8,  450, 206_000.0, "steel"),
)


# Table 12.8 - Service Factor Cs (Load Type vs. Daily Service Hours)
# Tuple order: (<= 3 hrs/day, 8 to 10 hrs/day, > 10 hrs/day up to 24 hrs/day)
TABLE_12_8_SERVICE_FACTOR: Dict[str, Tuple[float, float, float]] = {
    "steady":        (0.80, 1.00, 1.25),
    "light shocks":  (1.00, 1.25, 1.50),
    "medium shocks": (1.25, 1.50, 1.80),
    "heavy shocks":  (1.50, 1.80, 2.00),
}


# Table 12.2 - Standard Modules (Preferred Series, mm)
TABLE_12_2_STANDARD_MODULES: Tuple[float, ...] = (
    1.0, 1.25, 1.5, 2.0, 2.5, 3.0, 4.0, 5.0, 6.0,
    8.0, 10.0, 12.0, 16.0, 20.0, 25.0, 32.0, 40.0, 50.0,
)


# Tooth Error 'e' (mm) vs. Module (mm) by Gear Quality (DDH Table 12.13/12.14)
# Supports linear interpolation across module values.
TOOTH_ERROR_POINTS_MM: Dict[str, Tuple[Tuple[float, float], ...]] = {
    "ordinary": (
        (1.0, 0.045), (2.0, 0.050), (3.0, 0.056), (4.0, 0.064),
        (5.0, 0.072), (6.0, 0.080), (8.0, 0.090), (10.0, 0.100),
        (12.0, 0.112), (16.0, 0.125), (20.0, 0.140), (25.0, 0.160),
    ),
    "carefully_cut": (
        (1.0, 0.020), (2.0, 0.025), (3.0, 0.028), (4.0, 0.032),
        (5.0, 0.036), (6.0, 0.040), (8.0, 0.045), (10.0, 0.050),
        (12.0, 0.056), (16.0, 0.064), (20.0, 0.072), (25.0, 0.080),
    ),
    "precision": (
        (1.0, 0.010), (2.0, 0.0125), (3.0, 0.014), (4.0, 0.016),
        (5.0, 0.018), (6.0, 0.020), (8.0, 0.022), (10.0, 0.025),
        (12.0, 0.028), (16.0, 0.032), (20.0, 0.036), (25.0, 0.040),
    ),
}


# Dynamic Factor C reference points (N/mm) for 20 deg full-depth involute
# vs. Tooth Error 'e' (mm) for common material pairings (DDH Table 12.12).
DYNAMIC_FACTOR_C_TABLE: Dict[Tuple[str, str], Tuple[Tuple[float, float], ...]] = {
    ("cast_iron", "cast_iron"): (
        (0.0125, 71.5), (0.025, 143.0), (0.050, 286.0), (0.075, 429.0), (0.100, 572.0),
    ),
    ("cast_iron", "steel"): (
        (0.0125, 95.5), (0.025, 191.0), (0.050, 381.0), (0.075, 572.0), (0.100, 763.0),
    ),
    ("steel", "steel"): (
        (0.0125, 143.0), (0.025, 286.0), (0.050, 572.0), (0.075, 858.0), (0.100, 1144.0),
    ),
}


# Default Engineering Constants
DEFAULT_PRESSURE_ANGLE_DEG: float = 20.0
DEFAULT_FACE_WIDTH_FACTOR: float = 12.0   # b = 10*m to 12.5*m (12*m default)
BUCKINGHAM_K3_SI: float = 20.67           # SI unit factor in Buckingham's Eq.


# =============================================================================
# RESULT DATACLASSES (API / STREAMLIT SERIALIZABLE)
# =============================================================================

@dataclass
class SpurGearDesignInput:
    power_kw: float
    pinion_rpm: float
    z1: int
    z2: int
    pinion_material_idx: int
    gear_material_idx: int
    load_type: str
    service_hours_per_day: float
    gear_quality: str  # "ordinary" | "carefully_cut" | "precision"
    face_width_factor: float = DEFAULT_FACE_WIDTH_FACTOR
    pressure_angle_deg: float = DEFAULT_PRESSURE_ANGLE_DEG


@dataclass
class DesignCheckSummary:
    module_mm: float
    face_width_mm: float
    d1_mm: float
    d2_mm: float
    velocity_m_s: float
    cv: float
    ft_n: float
    fs_n: float
    error_e_mm: float
    dynamic_factor_c_n_mm: float
    fd_n: float
    ratio_factor_q: float
    wear_factor_k_mpa: float
    fw_n: float
    static_safe: bool
    dynamic_safe: bool
    wear_safe: bool
    all_safe: bool
    fos_static: float
    fos_dynamic: float
    fos_wear: float


@dataclass
class SpurGearDesignResult:
    inputs: SpurGearDesignInput
    pinion_material: GearMaterial
    gear_material: GearMaterial
    gear_ratio: float
    y_pinion: float
    y_gear: float
    Y_pinion: float
    Y_gear: float
    pinion_strength_index: float
    gear_strength_index: float
    weaker_member: Literal["Pinion", "Gear"]
    governing_sigma_d_mpa: float
    governing_y: float
    governing_Y: float
    service_factor_cs: float
    service_bucket_label: str
    rated_torque_nm: float
    design_torque_nm: float
    preliminary_module_mm: float
    preliminary_velocity_m_s: float
    preliminary_cv: float
    preliminary_ft_n: float
    selected_module_mm: float
    checks: DesignCheckSummary
    suggested_module_mm: Optional[float]
    verdict_message: str
    suggestions: List[str]


# =============================================================================
# UTILITY / INTERPOLATION FUNCTIONS
# =============================================================================

def linear_interpolate(x: float, points: Tuple[Tuple[float, float], ...]) -> float:
    """Piecewise linear interpolation with boundary clamping/linear extrapolation."""
    if x <= points[0][0]:
        return points[0][1]
    if x >= points[-1][0]:
        # Linear extrapolation beyond last tabulated point
        x0, y0 = points[-2]
        x1, y1 = points[-1]
        return y1 + (x - x1) * (y1 - y0) / (x1 - x0)

    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        if x0 <= x <= x1:
            return y0 + (x - x0) * (y1 - y0) / (x1 - x0)
    return points[-1][1]


def interpolate_tooth_error(module_mm: float, gear_quality: str) -> float:
    """Return interpolated composite tooth error 'e' (mm) for a given module & quality."""
    quality_key = normalize_quality(gear_quality)
    return linear_interpolate(module_mm, TOOTH_ERROR_POINTS_MM[quality_key])


def interpolate_dynamic_factor_c(
    error_mm: float,
    pinion_mat: GearMaterial,
    gear_mat: GearMaterial,
    pressure_angle_deg: float = DEFAULT_PRESSURE_ANGLE_DEG,
) -> float:
    """
    Calculate dynamic factor C (N/mm) using Buckingham's stiffness expression
    for 20 deg full-depth involute teeth, cross-checked with linear table
    interpolation when exact standard pairs are used:
        C = k * e / (1/E1 + 1/E2), where k = 0.111 for 20 deg full-depth.
    """
    pair = tuple(sorted((pinion_mat.category, gear_mat.category)))
    if abs(pressure_angle_deg - 20.0) < 1e-6 and pair in DYNAMIC_FACTOR_C_TABLE:
        return linear_interpolate(error_mm, DYNAMIC_FACTOR_C_TABLE[pair])

    # General Buckingham stiffness factor k for full-depth involute
    # k = 0.111 for 20 deg, 0.107 for 14.5 deg
    k_form = 0.111 if abs(pressure_angle_deg - 20.0) < 1.0 else 0.107
    elastic_compliance = (1.0 / pinion_mat.e_mpa) + (1.0 / gear_mat.e_mpa)
    return (k_form * error_mm) / elastic_compliance


def normalize_quality(gear_quality: str) -> str:
    """Normalize user quality label to canonical keys."""
    q = gear_quality.strip().lower().replace("_", " ")
    if q in ("1", "ordinary", "ordinary cut", "commercial"):
        return "ordinary"
    if q in ("2", "carefully", "carefully cut", "careful"):
        return "carefully_cut"
    if q in ("3", "precision", "ground", "very accurately cut", "very accurately cut & ground"):
        return "precision"
    raise ValueError(f"Unsupported gear quality: {gear_quality!r}")


# =============================================================================
# STEP 1: MATERIAL SELECTION
# =============================================================================

def get_material_by_index(index: int) -> GearMaterial:
    """Step 1: Fetch material from Table 12.7 using 1-based index."""
    for mat in TABLE_12_7_MATERIALS:
        if mat.index == index:
            return mat
    raise ValueError(f"Invalid material index {index}. Choose between 1 and {len(TABLE_12_7_MATERIALS)}.")


# =============================================================================
# STEP 2: WEAKEST MEMBER IDENTIFICATION
# =============================================================================

def lewis_form_factor_y(teeth: int) -> float:
    """Lewis form factor y for 20 deg full-depth involute teeth: y = 0.154 - 0.912 / z."""
    if teeth <= 6:
        raise ValueError("Number of teeth must be greater than 6.")
    return 0.154 - (0.912 / teeth)


def identify_weakest_member(
    pinion_mat: GearMaterial,
    gear_mat: GearMaterial,
    z1: int,
    z2: int,
) -> Tuple[Literal["Pinion", "Gear"], float, float, float, float, float, float]:
    """
    Step 2: Compare (sigma_d * y) for Pinion and Gear.
    The member with the smaller product governs beam strength design.
    """
    y1 = lewis_form_factor_y(z1)
    y2 = lewis_form_factor_y(z2)
    Y1 = math.pi * y1
    Y2 = math.pi * y2

    idx1 = pinion_mat.sigma_d_mpa * y1
    idx2 = gear_mat.sigma_d_mpa * y2

    weaker: Literal["Pinion", "Gear"] = "Pinion" if idx1 <= idx2 else "Gear"
    return weaker, y1, y2, Y1, Y2, idx1, idx2


# =============================================================================
# STEP 3: SERVICE FACTOR Cs & TANGENTIAL FORCE Ft
# =============================================================================

def get_service_factor_cs(load_type: str, service_hours_per_day: float) -> Tuple[float, str]:
    """Step 3a: Look up Service Factor Cs from Table 12.8."""
    key = load_type.strip().lower()
    aliases = {
        "1": "steady",
        "steady": "steady",
        "2": "light shocks",
        "light": "light shocks",
        "light shocks": "light shocks",
        "3": "medium shocks",
        "medium": "medium shocks",
        "medium shocks": "medium shocks",
        "4": "heavy shocks",
        "heavy": "heavy shocks",
        "heavy shocks": "heavy shocks",
    }
    if key not in aliases:
        raise ValueError("Load type must be Steady, Light shocks, Medium shocks, or Heavy shocks.")

    canonical_load = aliases[key]
    row = TABLE_12_8_SERVICE_FACTOR[canonical_load]

    if service_hours_per_day <= 3.0:
        return row[0], "<= 3 hrs/day (Intermittent)"
    if service_hours_per_day <= 10.0:
        return row[1], "8-10 hrs/day (Normal shift)"
    return row[2], "> 10 hrs/day (Continuous)"


def calculate_tangential_force_ft(power_kw: float, cs: float, velocity_m_s: float) -> float:
    """Step 3b: Tangential design load Ft = (1000 * P * Cs) / v  (N)."""
    if velocity_m_s <= 0:
        raise ValueError("Pitch line velocity must be positive.")
    return (1000.0 * power_kw * cs) / velocity_m_s


def calculate_velocity_factor_cv(velocity_m_s: float, gear_quality: str) -> float:
    """
    Barth's Velocity Factor Cv:
      - Ordinary cut (v <= 8 m/s):             3.05 / (3.05 + v)
      - Carefully cut (v <= 13 m/s):           4.58 / (4.58 + v)
      - Very accurately cut & ground (6-20):   6.10 / (6.10 + v)
    """
    q = normalize_quality(gear_quality)
    if q == "ordinary":
        return 3.05 / (3.05 + velocity_m_s)
    if q == "carefully_cut":
        return 4.58 / (4.58 + velocity_m_s)
    return 6.10 / (6.10 + velocity_m_s)


# =============================================================================
# STEP 4 & 5: PRELIMINARY MODULE (LEWIS) & STANDARD MODULE SELECTION
# =============================================================================

def calculate_preliminary_module(
    power_kw: float,
    pinion_rpm: float,
    z1: int,
    cs: float,
    sigma_d_mpa: float,
    Y: float,
    gear_quality: str,
    face_width_factor: float = DEFAULT_FACE_WIDTH_FACTOR,
) -> Tuple[float, float, float, float]:
    """
    Step 4: Solve Lewis Equation Ft = sigma_d * Cv * b * Y * m for module m (mm).

    Because v = (pi * m * z1 * n1) / 60000 and b = k_b * m both depend on m,
    we solve f(m) = sigma_d * Cv(v(m)) * (k_b * m) * Y * m - Ft(v(m)) = 0
    using high-precision bisection, yielding exact simultaneous convergence of
    m, v, Cv, and Ft.
    """
    def pitch_velocity(m_val: float) -> float:
        d1_mm = m_val * z1
        return (math.pi * d1_mm * pinion_rpm) / 60_000.0

    def residual(m_val: float) -> float:
        v_val = pitch_velocity(m_val)
        cv_val = calculate_velocity_factor_cv(v_val, gear_quality)
        ft_val = calculate_tangential_force_ft(power_kw, cs, v_val)
        b_val = face_width_factor * m_val
        beam_allowable = sigma_d_mpa * cv_val * b_val * Y * m_val
        return beam_allowable - ft_val

    low, high = 0.05, 100.0
    while residual(high) < 0 and high < 1000.0:
        high *= 2.0

    for _ in range(100):
        mid = 0.5 * (low + high)
        if residual(mid) >= 0:
            high = mid
        else:
            low = mid

    m_prelim = high
    v_prelim = pitch_velocity(m_prelim)
    cv_prelim = calculate_velocity_factor_cv(v_prelim, gear_quality)
    ft_prelim = calculate_tangential_force_ft(power_kw, cs, v_prelim)
    return m_prelim, v_prelim, cv_prelim, ft_prelim


def select_standard_module(preliminary_module_mm: float) -> float:
    """Step 5: Pick the smallest standard module >= preliminary_module_mm from Table 12.2."""
    for mod in TABLE_12_2_STANDARD_MODULES:
        if mod >= preliminary_module_mm:
            return mod
    return TABLE_12_2_STANDARD_MODULES[-1]


# =============================================================================
# STEPS 6, 7 & 8: STATIC, DYNAMIC (BUCKINGHAM), AND WEAR CHECKS
# =============================================================================

def calculate_wear_stress_factor_k(
    pinion_mat: GearMaterial,
    gear_mat: GearMaterial,
    pressure_angle_deg: float = DEFAULT_PRESSURE_ANGLE_DEG,
) -> float:
    """
    Buckingham's Load-Stress Factor K (MPa):
        K = (sigma_es^2 * sin(phi) / 1.4) * (1/E1 + 1/E2)
    where surface endurance limit sigma_es = 2.75 * BHN_eff - 70 (MPa)
    using average BHN for steel-steel pairs or conservative min BHN otherwise.
    """
    if pinion_mat.category == "steel" and gear_mat.category == "steel":
        bhn_eff = 0.5 * (pinion_mat.bhn + gear_mat.bhn)
    else:
        bhn_eff = float(min(pinion_mat.bhn, gear_mat.bhn))

    sigma_es = max(120.0, 2.75 * bhn_eff - 70.0)
    phi_rad = math.radians(pressure_angle_deg)
    compliance = (1.0 / pinion_mat.e_mpa) + (1.0 / gear_mat.e_mpa)
    return ((sigma_es ** 2) * math.sin(phi_rad) / 1.4) * compliance


def evaluate_module_checks(
    module_mm: float,
    inputs: SpurGearDesignInput,
    pinion_mat: GearMaterial,
    gear_mat: GearMaterial,
    governing_sigma_d_mpa: float,
    governing_Y: float,
    cs: float,
) -> DesignCheckSummary:
    """Run Steps 6 (Static), 7 (Dynamic), and 8 (Wear) for a candidate standard module."""
    b_mm = inputs.face_width_factor * module_mm
    d1_mm = module_mm * inputs.z1
    d2_mm = module_mm * inputs.z2
    v_m_s = (math.pi * d1_mm * inputs.pinion_rpm) / 60_000.0
    cv = calculate_velocity_factor_cv(v_m_s, inputs.gear_quality)
    ft_n = calculate_tangential_force_ft(inputs.power_kw, cs, v_m_s)

    # Step 6: Static Beam Strength (Fs = sigma_d * b * Y * m)
    fs_n = governing_sigma_d_mpa * b_mm * governing_Y * module_mm

    # Step 7: Buckingham Dynamic Load
    e_mm = interpolate_tooth_error(module_mm, inputs.gear_quality)
    c_n_mm = interpolate_dynamic_factor_c(e_mm, pinion_mat, gear_mat, inputs.pressure_angle_deg)
    cb_plus_ft = (c_n_mm * b_mm) + ft_n
    kv = BUCKINGHAM_K3_SI * v_m_s
    fd_n = ft_n + (kv * cb_plus_ft) / (kv + math.sqrt(cb_plus_ft))

    # Step 8: Wear Load (Fw = d1 * b * Q * K)
    ratio_factor_q = (2.0 * inputs.z2) / (inputs.z1 + inputs.z2)
    k_mpa = calculate_wear_stress_factor_k(pinion_mat, gear_mat, inputs.pressure_angle_deg)
    fw_n = d1_mm * b_mm * ratio_factor_q * k_mpa

    static_safe = fs_n >= ft_n
    dynamic_safe = fs_n >= fd_n
    wear_safe = fw_n >= fd_n
    all_safe = static_safe and dynamic_safe and wear_safe

    return DesignCheckSummary(
        module_mm=module_mm,
        face_width_mm=b_mm,
        d1_mm=d1_mm,
        d2_mm=d2_mm,
        velocity_m_s=v_m_s,
        cv=cv,
        ft_n=ft_n,
        fs_n=fs_n,
        error_e_mm=e_mm,
        dynamic_factor_c_n_mm=c_n_mm,
        fd_n=fd_n,
        ratio_factor_q=ratio_factor_q,
        wear_factor_k_mpa=k_mpa,
        fw_n=fw_n,
        static_safe=static_safe,
        dynamic_safe=dynamic_safe,
        wear_safe=wear_safe,
        all_safe=all_safe,
        fos_static=fs_n / ft_n,
        fos_dynamic=fs_n / fd_n,
        fos_wear=fw_n / fd_n,
    )


# =============================================================================
# STEP 9: ORCHESTRATOR & RECOMMENDATION ENGINE
# =============================================================================

def design_spur_gear(inputs: SpurGearDesignInput) -> SpurGearDesignResult:
    """Execute the complete 9-step Spur Gear Design pipeline."""
    if inputs.power_kw <= 0 or inputs.pinion_rpm <= 0:
        raise ValueError("Power (kW) and Pinion Speed (rpm) must be positive.")

    # Step 1: Material Selection
    pinion_mat = get_material_by_index(inputs.pinion_material_idx)
    gear_mat = get_material_by_index(inputs.gear_material_idx)

    # Step 2: Weakest Member
    weaker, y1, y2, Y1, Y2, idx1, idx2 = identify_weakest_member(
        pinion_mat, gear_mat, inputs.z1, inputs.z2
    )
    gov_mat = pinion_mat if weaker == "Pinion" else gear_mat
    gov_y = y1 if weaker == "Pinion" else y2
    gov_Y = Y1 if weaker == "Pinion" else Y2

    # Step 3: Service Factor & Torque Basis
    cs, service_label = get_service_factor_cs(inputs.load_type, inputs.service_hours_per_day)
    rated_torque_nm = (1000.0 * inputs.power_kw * 60.0) / (2.0 * math.pi * inputs.pinion_rpm)
    design_torque_nm = rated_torque_nm * cs

    # Step 4: Preliminary Module via Lewis Equation
    m_prelim, v_prelim, cv_prelim, ft_prelim = calculate_preliminary_module(
        power_kw=inputs.power_kw,
        pinion_rpm=inputs.pinion_rpm,
        z1=inputs.z1,
        cs=cs,
        sigma_d_mpa=gov_mat.sigma_d_mpa,
        Y=gov_Y,
        gear_quality=inputs.gear_quality,
        face_width_factor=inputs.face_width_factor,
    )

    # Step 5: Select Standard Module from Table 12.2
    selected_m = select_standard_module(m_prelim)

    # Steps 6, 7, 8: Strength & Durability Checks
    checks = evaluate_module_checks(
        module_mm=selected_m,
        inputs=inputs,
        pinion_mat=pinion_mat,
        gear_mat=gear_mat,
        governing_sigma_d_mpa=gov_mat.sigma_d_mpa,
        governing_Y=gov_Y,
        cs=cs,
    )

    # Step 9: Verdict & Actionable Recommendations
    suggested_module: Optional[float] = None
    suggestions: List[str] = []

    if checks.all_safe:
        verdict = "Design is SAFE under Static, Dynamic and Wear loading"
        # Advisory note if velocity exceeds Barth formula nominal range
        q = normalize_quality(inputs.gear_quality)
        if q == "ordinary" and checks.velocity_m_s > 8.0:
            suggestions.append(
                f"Pitch velocity ({checks.velocity_m_s:.2f} m/s) exceeds 8 m/s for ordinary cut gears; "
                "consider upgrading to Carefully Cut or Precision gears."
            )
        elif q == "carefully_cut" and checks.velocity_m_s > 13.0:
            suggestions.append(
                f"Pitch velocity ({checks.velocity_m_s:.2f} m/s) exceeds 13 m/s for carefully cut gears; "
                "consider upgrading to Precision/Ground gears."
            )
    else:
        for candidate_m in TABLE_12_2_STANDARD_MODULES:
            if candidate_m > selected_m:
                cand_check = evaluate_module_checks(
                    module_mm=candidate_m,
                    inputs=inputs,
                    pinion_mat=pinion_mat,
                    gear_mat=gear_mat,
                    governing_sigma_d_mpa=gov_mat.sigma_d_mpa,
                    governing_Y=gov_Y,
                    cs=cs,
                )
                if cand_check.all_safe:
                    suggested_module = candidate_m
                    break

        if suggested_module is not None:
            verdict = f"Design is NOT SAFE. Suggested action: Increase module to {suggested_module:g} mm"
        else:
            verdict = (
                "Design is NOT SAFE. Suggested action: Increase module above 50 mm, "
                "upgrade gear material / surface hardness (BHN), or widen face width"
            )

        if not checks.static_safe:
            suggestions.append(f"Static Strength failed (Fs = {checks.fs_n:.1f} N < Ft = {checks.ft_n:.1f} N).")
        if not checks.dynamic_safe:
            suggestions.append(
                f"Dynamic Load failed (Fs = {checks.fs_n:.1f} N < Fd = {checks.fd_n:.1f} N). "
                "Upgrading gear quality reduces tooth error 'e' and dynamic load Fd."
            )
        if not checks.wear_safe:
            suggestions.append(
                f"Wear Load failed (Fw = {checks.fw_n:.1f} N < Fd = {checks.fd_n:.1f} N). "
                "Surface hardening (higher BHN) significantly boosts wear capacity Fw."
            )

    return SpurGearDesignResult(
        inputs=inputs,
        pinion_material=pinion_mat,
        gear_material=gear_mat,
        gear_ratio=inputs.z2 / inputs.z1,
        y_pinion=y1,
        y_gear=y2,
        Y_pinion=Y1,
        Y_gear=Y2,
        pinion_strength_index=idx1,
        gear_strength_index=idx2,
        weaker_member=weaker,
        governing_sigma_d_mpa=gov_mat.sigma_d_mpa,
        governing_y=gov_y,
        governing_Y=gov_Y,
        service_factor_cs=cs,
        service_bucket_label=service_label,
        rated_torque_nm=rated_torque_nm,
        design_torque_nm=design_torque_nm,
        preliminary_module_mm=m_prelim,
        preliminary_velocity_m_s=v_prelim,
        preliminary_cv=cv_prelim,
        preliminary_ft_n=ft_prelim,
        selected_module_mm=selected_m,
        checks=checks,
        suggested_module_mm=suggested_module,
        verdict_message=verdict,
        suggestions=suggestions,
    )


def result_to_dict(result: SpurGearDesignResult) -> Dict:
    """Convenience serializer for FastAPI / Flask / Streamlit JSON responses."""
    return asdict(result)


# =============================================================================
# CONSOLE UI & FORMATTED REPORT
# =============================================================================

def print_banner() -> None:
    print("=" * 76)
    print("  FORGEAI — SPUR GEAR DESIGN ASSISTANT (DESIGN DATA HANDBOOK PROCEDURE)")
    print("  20 deg Full-Depth Involute System  |  SI Units (N, mm, MPa, m/s, kW)")
    print("=" * 76)


def print_materials_table() -> None:
    print("\n--- Table 12.7: Allowable Static Stress (sigma_d) & Hardness (BHN) ---")
    print(f"{'No.':<4} {'Material':<38} {'sigma_d (MN/m^2)':>16} {'BHN':>7}")
    print("-" * 68)
    for m in TABLE_12_7_MATERIALS:
        print(f"{m.index:<4} {m.name:<38} {m.sigma_d_mpa:>16.1f} {m.bhn:>7}")


def prompt_float(label: str, min_val: float = 0.0) -> float:
    while True:
        raw = input(label).strip()
        try:
            val = float(raw)
            if val <= min_val:
                print(f"  Please enter a value greater than {min_val}.")
                continue
            return val
        except ValueError:
            print("  Invalid number. Please try again.")


def prompt_int(label: str, min_val: int = 1, max_val: Optional[int] = None) -> int:
    while True:
        raw = input(label).strip()
        try:
            val = int(raw)
            if val < min_val or (max_val is not None and val > max_val):
                bound = f"{min_val}..{max_val}" if max_val is not None else f">= {min_val}"
                print(f"  Please enter an integer in range ({bound}).")
                continue
            return val
        except ValueError:
            print("  Invalid integer. Please try again.")


def prompt_teeth_and_ratio() -> Tuple[int, int]:
    print("\nSpecify Gear Geometry:")
    print("  [1] Enter Pinion teeth (z1) and Gear ratio (i)")
    print("  [2] Enter Pinion teeth (z1) and Gear teeth (z2) directly")
    mode = prompt_int("Choose option (1 or 2): ", min_val=1, max_val=2)

    z1 = prompt_int("Enter number of teeth on Pinion (z1, e.g. 18): ", min_val=12)
    if mode == 1:
        ratio = prompt_float("Enter Gear Ratio (i = z2 / z1, e.g. 3.0): ", min_val=0.999)
        z2 = round(z1 * ratio)
        print(f"  -> Computed Gear teeth z2 = {z2} (actual ratio i = {z2 / z1:.3f})")
    else:
        z2 = prompt_int("Enter number of teeth on Gear (z2): ", min_val=z1)
    return z1, z2


def prompt_load_type() -> str:
    print("\nType of Load (Table 12.8):")
    print("  1. Steady")
    print("  2. Light shocks")
    print("  3. Medium shocks")
    print("  4. Heavy shocks")
    choice = prompt_int("Select load type (1-4): ", min_val=1, max_val=4)
    return {1: "Steady", 2: "Light shocks", 3: "Medium shocks", 4: "Heavy shocks"}[choice]


def prompt_gear_quality() -> str:
    print("\nGear Manufacturing Quality (Barth's Velocity Factor Cv):")
    print("  1. Ordinary cut gears (v <= 8 m/s)")
    print("  2. Carefully cut gears (v <= 13 m/s)")
    print("  3. Very accurately cut & ground / Precision (6-20 m/s)")
    choice = prompt_int("Select gear quality (1-3): ", min_val=1, max_val=3)
    return {1: "ordinary", 2: "carefully_cut", 3: "precision"}[choice]


def collect_user_inputs() -> SpurGearDesignInput:
    power_kw = prompt_float("Enter Power to be transmitted (kW): ", min_val=0.0)
    pinion_rpm = prompt_float("Enter Pinion speed (rpm): ", min_val=0.0)
    z1, z2 = prompt_teeth_and_ratio()

    print_materials_table()
    pinion_idx = prompt_int("\nSelect Pinion Material (1-18): ", min_val=1, max_val=18)
    gear_idx = prompt_int("Select Gear Material (1-18): ", min_val=1, max_val=18)

    load_type = prompt_load_type()
    hours = prompt_float("Enter hours of service per day (e.g., 8 or 24): ", min_val=0.0)
    quality = prompt_gear_quality()

    return SpurGearDesignInput(
        power_kw=power_kw,
        pinion_rpm=pinion_rpm,
        z1=z1,
        z2=z2,
        pinion_material_idx=pinion_idx,
        gear_material_idx=gear_idx,
        load_type=load_type,
        service_hours_per_day=hours,
        gear_quality=quality,
    )


def print_design_report(res: SpurGearDesignResult) -> None:
    c = res.checks
    print("\n" + "=" * 76)
    print("  SPUR GEAR DESIGN CALCULATION REPORT")
    print("=" * 76)

    print("\n[STEP 1] Material Selection (Table 12.7)")
    print(f"  Pinion : {res.pinion_material.name} (sigma_d1 = {res.pinion_material.sigma_d_mpa} MPa, BHN = {res.pinion_material.bhn})")
    print(f"  Gear   : {res.gear_material.name} (sigma_d2 = {res.gear_material.sigma_d_mpa} MPa, BHN = {res.gear_material.bhn})")

    print("\n[STEP 2] Weakest Member Identification (20 deg Full-Depth: y = 0.154 - 0.912/z)")
    print(f"  Pinion : z1 = {res.inputs.z1}, y1 = {res.y_pinion:.4f}, Y1 = {res.Y_pinion:.4f}, sigma_d1 * y1 = {res.pinion_strength_index:.3f} MPa")
    print(f"  Gear   : z2 = {res.inputs.z2}, y2 = {res.y_gear:.4f}, Y2 = {res.Y_gear:.4f}, sigma_d2 * y2 = {res.gear_strength_index:.3f} MPa")
    print(f"  => Weakest Member: {res.weaker_member} (Governing sigma_d = {res.governing_sigma_d_mpa:.1f} MPa, Y = {res.governing_Y:.4f})")

    print("\n[STEP 3] Service Factor & Tangential Force Basis (Table 12.8)")
    print(f"  Load Type / Service : {res.inputs.load_type} | {res.inputs.service_hours_per_day:g} hrs/day [{res.service_bucket_label}]")
    print(f"  Service Factor (Cs) : {res.service_factor_cs:.2f}")
    print(f"  Rated Torque (Mt)   : {res.rated_torque_nm:.2f} N-m")
    print(f"  Design Torque (Mt*Cs): {res.design_torque_nm:.2f} N-m")
    print(f"  Formula             : Ft = (1000 * P * Cs) / v  = {1000 * res.inputs.power_kw * res.service_factor_cs:,.1f} / v  [N]")

    print("\n[STEP 4] Preliminary Module via Lewis Equation (Ft = sigma_d * Cv * b * Y * m)")
    print(f"  Assumed Face Width  : b = {res.inputs.face_width_factor:g} * m")
    print(f"  Converged Velocity  : v = {res.preliminary_velocity_m_s:.3f} m/s  |  Barth's Cv = {res.preliminary_cv:.4f}")
    print(f"  Tangential Force Ft : {res.preliminary_ft_n:.2f} N")
    print(f"  Calculated Module m : {res.preliminary_module_mm:.3f} mm")

    print("\n[STEP 5] Standard Module Selection (Table 12.2)")
    print(f"  Selected Module (m) : {res.selected_module_mm:g} mm")
    print(f"  Pitch Diameters     : d1 = {c.d1_mm:g} mm, d2 = {c.d2_mm:g} mm  (Ratio = {res.gear_ratio:.3f})")
    print(f"  Face Width (b = 12m): {c.face_width_mm:g} mm")
    print(f"  Actual Velocity (v) : {c.velocity_m_s:.3f} m/s  |  Barth's Cv = {c.cv:.4f}")
    print(f"  Actual Tangential Ft: {c.ft_n:.2f} N")

    print("\n[STEP 6] Static Strength Check (Fs = sigma_d * b * Y * m)")
    print(f"  Beam Strength (Fs)  : {c.fs_n:,.2f} N")
    print(f"  Static FOS (Fs/Ft)  : {c.fos_static:.2f}  --> {'PASS' if c.static_safe else 'FAIL'} (Need Fs >= Ft)")

    print("\n[STEP 7] Dynamic Load Check (Buckingham's Equation)")
    print(f"  Tooth Error (e)     : {c.error_e_mm:.4f} mm  (Interpolated for {res.inputs.gear_quality})")
    print(f"  Dynamic Factor (C)  : {c.dynamic_factor_c_n_mm:.2f} N/mm")
    print(f"  Dynamic Load (Fd)   : {c.fd_n:,.2f} N")
    print(f"  Dynamic FOS (Fs/Fd) : {c.fos_dynamic:.2f}  --> {'PASS' if c.dynamic_safe else 'FAIL'} (Need Fs >= Fd)")

    print("\n[STEP 8] Wear Load Check (Fw = d1 * b * Q * K)")
    print(f"  Ratio Factor (Q)    : {c.ratio_factor_q:.4f}")
    print(f"  Load-Stress Factor K: {c.wear_factor_k_mpa:.4f} MPa")
    print(f"  Wear Capacity (Fw)  : {c.fw_n:,.2f} N")
    print(f"  Wear FOS (Fw/Fd)    : {c.fos_wear:.2f}  --> {'PASS' if c.wear_safe else 'FAIL'} (Need Fw >= Fd)")

    print("\n" + "-" * 76)
    print(f"[STEP 9] FINAL VERDICT: {res.verdict_message}")
    for note in res.suggestions:
        print(f"  • {note}")
    print("=" * 76 + "\n")


def main() -> None:
    print_banner()
    inputs = collect_user_inputs()
    result = design_spur_gear(inputs)
    print_design_report(result)


if __name__ == "__main__":
    main()
