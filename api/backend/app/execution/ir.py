"""
Python mirror of Trace IR v2 types for backend tracers and Problem mode.
"""

from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field

IRStructureKind = Literal[
    "array",
    "string",
    "matrix",
    "hashmap",
    "set",
    "queue",
    "stack",
    "deque",
    "pq",
    "tree",
    "linkedlist",
    "graph",
]

IREventOp = Literal[
    "enqueue",
    "dequeue",
    "push",
    "pop",
    "visit",
    "swap",
    "compare",
    "pointer_move",
    "map_put",
    "map_get",
    "set_add",
    "cell_write",
    "call",
    "return",
    "relax_edge",
    "window_move",
]


class IRNode(BaseModel):
    id: str
    val: Any
    leftId: Optional[str] = None
    rightId: Optional[str] = None
    nextId: Optional[str] = None
    label: Optional[str] = None


class IREdge(BaseModel):
    from_node: str = Field(..., alias="from")
    to: str
    weight: Optional[Any] = None

    model_config = {"populate_by_name": True}


class IRStructure(BaseModel):
    id: str
    kind: IRStructureKind
    label: str
    items: Optional[List[Any]] = None
    entries: Optional[Dict[str, Any]] = None
    nodes: Optional[List[IRNode]] = None
    edges: Optional[List[IREdge]] = None


class IRFrame(BaseModel):
    id: str
    fn: str
    args: Dict[str, str] = Field(default_factory=dict)
    depth: int = 1
    line: Optional[int] = None
    returnValue: Optional[str] = None


class IREvent(BaseModel):
    op: IREventOp
    structureId: str
    item: Optional[Any] = None
    index: Optional[int] = None
    indices: Optional[List[int]] = None
    pointer: Optional[str] = None
    key: Optional[str] = None
    value: Optional[Any] = None
    from_node: Optional[str] = Field(default=None, alias="from")
    to: Optional[str] = None
    weight: Optional[float] = None
    row: Optional[int] = None
    col: Optional[int] = None
    start: Optional[int] = None
    end: Optional[int] = None
    fn: Optional[str] = None
    args: Optional[Dict[str, str]] = None

    model_config = {"populate_by_name": True}


class IRVar(BaseModel):
    name: str
    value: str
    changed: bool = False


class IRStep(BaseModel):
    line: Optional[int] = None
    structures: List[IRStructure] = Field(default_factory=list)
    frames: List[IRFrame] = Field(default_factory=list)
    events: List[IREvent] = Field(default_factory=list)
    vars: List[IRVar] = Field(default_factory=list)
