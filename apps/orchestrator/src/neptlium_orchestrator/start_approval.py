import argparse
import asyncio

from temporalio.client import Client

from .contracts import ApprovalRequest
from .settings import Settings
from .workflows import ApprovalWorkflow


async def start_approval(request: ApprovalRequest) -> str:
    settings = Settings.from_env()
    client = await Client.connect(
        settings.temporal_address,
        namespace=settings.temporal_namespace,
    )
    handle = await client.start_workflow(
        ApprovalWorkflow.run,
        request,
        id=f"neptlium-approval-{request.approval_id}",
        task_queue=settings.temporal_task_queue,
    )
    return handle.id


def main() -> None:
    parser = argparse.ArgumentParser(description="Start a local Neptlium ONE approval workflow")
    parser.add_argument("--approval-id", required=True)
    parser.add_argument("--requested-by", required=True)
    parser.add_argument("--action-type", required=True)
    parser.add_argument("--target", required=True)
    parser.add_argument("--action-sha256", required=True)
    parser.add_argument("--expires-in-seconds", type=int, default=86400)
    args = parser.parse_args()
    request = ApprovalRequest(
        approval_id=args.approval_id,
        requested_by=args.requested_by,
        action_type=args.action_type,
        target=args.target,
        action_sha256=args.action_sha256,
        expires_in_seconds=args.expires_in_seconds,
    )
    print(asyncio.run(start_approval(request)))


if __name__ == "__main__":
    main()
