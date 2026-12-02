from dataclasses import dataclass
import os


@dataclass(frozen=True)
class Settings:
    temporal_address: str
    temporal_namespace: str
    temporal_task_queue: str

    @classmethod
    def from_env(cls) -> "Settings":
        address = os.getenv("TEMPORAL_ADDRESS", "localhost:7233").strip()
        namespace = os.getenv("TEMPORAL_NAMESPACE", "default").strip()
        task_queue = os.getenv("TEMPORAL_TASK_QUEUE", "neptlium-one-local").strip()
        if not address or not namespace or not task_queue:
            raise ValueError("Temporal address, namespace and task queue must be configured")
        return cls(address, namespace, task_queue)
