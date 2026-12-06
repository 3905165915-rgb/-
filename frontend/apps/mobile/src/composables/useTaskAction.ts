import { toUiError } from '@hulao/api-client'
import { useTaskAction as useSharedTaskAction } from '@hulao/shared/task-action'
import {
  accountKey,
  mode,
  gateway,
  queryClient,
  queryKey,
  fetchTasks,
  useTasks,
  refreshData,
  errorMessage,
  localDraftsClearing,
} from '../services/data'

export function useTaskAction(
  taskId: () => string,
  draftId?: () => string | undefined,
  enabled?: () => boolean,
) {
  return useSharedTaskAction(
    {
      mode,
      accountKey,
      localDraftsClearing,
      useTasks,
      fetchLatestTasks: () =>
        queryClient.fetchQuery({
          queryKey: queryKey('tasks'),
          queryFn: fetchTasks,
          staleTime: 0,
        }),
      completeTask: (id, payload) => gateway.completeTask(id, payload),
      refreshData,
      errorKind: (error) => toUiError(error).kind,
      errorMessage,
    },
    taskId,
    draftId,
    enabled,
  )
}
