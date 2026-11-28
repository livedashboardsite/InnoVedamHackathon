"""Data models for workflow reconstruction, conformance, bottlenecks, and recommendations."""

from dataclasses import asdict, dataclass, field
from datetime import datetime
from typing import Any, Dict, List, Optional


@dataclass(frozen=True)
class EventRecord:
    """Single lifecycle event parsed from operational activity logs."""

    case_id: str
    activity: str
    timestamp: datetime
    actor: str = "unknown"
    lifecycle: str = "complete"
    duration_minutes: Optional[float] = None
    metadata: Dict[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class SopDefinition:
    """Intended standard operating procedure and authorized alternatives for a domain."""

    domain: str
    standard_path: List[str]
    authorized_alternatives: List[List[str]] = field(default_factory=list)
    mandatory_controls: List[str] = field(default_factory=list)
    approval_activities: List[str] = field(default_factory=list)
    terminal_activities: List[str] = field(default_factory=list)
    queue_delay_threshold_minutes: float = 120.0


@dataclass
class StepTiming:
    """Wait and processing timing for a reconstructed step inside a case."""

    activity: str
    actor: str
    wait_minutes: float
    processing_minutes: float


@dataclass
class ReconstructedCase:
    """Chronologically ordered trace and timing metrics for one case."""

    case_id: str
    ordered_path: List[str]
    steps: List[StepTiming]
    elapsed_minutes: float
    total_wait_minutes: float
    total_processing_minutes: float
    longest_wait_step: Optional[str]
    longest_wait_minutes: float
    is_incomplete: bool


@dataclass
class VariantSummary:
    """Aggregated process variant discovered from reconstructed cases."""

    variant_id: str
    path: List[str]
    case_count: int
    share_pct: float
    avg_elapsed_minutes: float
    case_ids: List[str]


@dataclass
class DeviationFinding:
    """Conformance evaluation and risk classification for a case."""

    case_id: str
    classification: str
    flags: List[str]
    is_harmful: bool
    is_beneficial_alternative: bool
    evidence: Dict[str, Any]


@dataclass
class BottleneckMetric:
    """Step-level or transition-level delay summary across observed cases."""

    step: str
    occurrences: int
    avg_wait_minutes: float
    max_wait_minutes: float
    avg_processing_minutes: float
    example_case_ids: List[str]


@dataclass
class Recommendation:
    """Evidence-backed process improvement recommendation separating facts from assumptions."""

    title: str
    target_issue: str
    estimated_time_saved_minutes: float
    affected_case_count: int
    evidence: List[str]
    assumptions: List[str]
    supporting_case_ids: List[str]


@dataclass
class AnalysisReport:
    """Top-level structured output for operational intelligence reporting."""

    domain: str
    total_cases: int
    total_events: int
    cases: List[ReconstructedCase]
    variants: List[VariantSummary]
    dfg_edges: Dict[str, int]
    deviations: List[DeviationFinding]
    bottlenecks: List[BottleneckMetric]
    recommendations: List[Recommendation]

    def to_dict(self) -> Dict[str, Any]:
        """Serialize the report to JSON-compatible dictionaries."""
        return asdict(self)
