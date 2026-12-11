#!/usr/bin/env bash
# The queue workflow owns selection/reservation. Completion events also wake it up.
set -euo pipefail
gh workflow run pipeline-queue.yml --ref "${BASE_BRANCH:-main}"
