import type { CommentPinPayload } from '../../../src/types/comment-pin-payload'
import { t } from '../i18n'
import { getDeepActiveElement, isNodeInsideHost } from '../lib/shadow-dom'
import {
  postCommentDelete,
  postCommentEdit,
  postCommentRelocateStart,
  postCommentReply,
  postCommentResolve,
} from './message-bus'

export function mountCommentPopupInteractions(root: HTMLDivElement, comment: CommentPinPayload): void {
  const queryRoot: ParentNode = root.shadowRoot ?? root
  const resolveButton = queryRoot.querySelector('.mk-comment-pin-popup__resolve')
  const textarea = queryRoot.querySelector('.mk-comment-pin-popup__textarea')
  const submitButton = queryRoot.querySelector('.mk-comment-pin-popup__submit')
  const actionsTriggers = queryRoot.querySelectorAll('.mk-comment-pin-popup__actions-trigger')
  const actionsMenu = queryRoot.querySelector('.mk-comment-pin-popup__actions-menu')
  const editAction = queryRoot.querySelector('.mk-comment-pin-popup__actions-item[data-action="edit"]')
  const relocateAction = queryRoot.querySelector('.mk-comment-pin-popup__actions-item[data-action="relocate"]')
  const deleteAction = queryRoot.querySelector('.mk-comment-pin-popup__actions-item[data-action="delete"]')
  if (
    !(resolveButton instanceof HTMLButtonElement) ||
    !(textarea instanceof HTMLTextAreaElement) ||
    !(submitButton instanceof HTMLButtonElement) ||
    actionsTriggers.length === 0 ||
    !(actionsMenu instanceof HTMLDivElement) ||
    !(editAction instanceof HTMLButtonElement) ||
    !(relocateAction instanceof HTMLButtonElement) ||
    !(deleteAction instanceof HTMLButtonElement)
  ) {
    return
  }

  const cleanupTasks: Array<() => void> = []
  let isClosed = false
  const cleanup = (): void => {
    if (isClosed) {
      return
    }
    isClosed = true
    cleanupTasks.forEach(run => run())
    cleanupTasks.length = 0
  }
  const closePopup = (): void => {
    cleanup()
    root.remove()
  }

  resolveButton.disabled = !comment.canResolve
  const resolveLabel = comment.isResolved ? t('comment.actions.unresolve') : t('comment.actions.resolve')
  resolveButton.title = resolveLabel
  resolveButton.setAttribute('aria-label', resolveLabel)
  resolveButton.setAttribute('aria-pressed', comment.isResolved ? 'true' : 'false')
  resolveButton.addEventListener('click', event => {
    event.preventDefault()
    event.stopPropagation()
    if (!comment.canResolve) {
      return
    }
    postCommentResolve(comment)
    closePopup()
  })

  let isActionsMenuOpen = false
  let activeActionsTrigger: HTMLButtonElement | null = null
  let activeActionsTarget: 'parent' | 'reply' = 'parent'
  let activeDeleteTarget: 'parent' | 'reply' = 'parent'
  let activeDeleteId = comment.id
  let activeCanManage = comment.canManage
  let activeEditId = comment.id
  const hasInputValue = (value: string): boolean => value.trim().length > 0

  const positionActionsMenu = (): void => {
    if (!(activeActionsTrigger instanceof HTMLButtonElement)) {
      return
    }
    const rootRect = root.getBoundingClientRect()
    const triggerRect = activeActionsTrigger.getBoundingClientRect()
    const top = triggerRect.bottom - rootRect.top + 4
    const right = rootRect.right - triggerRect.right
    actionsMenu.style.top = `${Math.max(top, 0)}px`
    actionsMenu.style.right = `${Math.max(right, 0)}px`
  }

  const setActiveActionPayload = (trigger: HTMLButtonElement): void => {
    const target = trigger.dataset.commentTarget
    const id = trigger.dataset.commentId
    activeCanManage = trigger.dataset.commentCanManage === 'true'
    editAction.disabled = !activeCanManage
    relocateAction.disabled = !activeCanManage
    deleteAction.disabled = !activeCanManage

    if (target === 'reply' && typeof id === 'string' && id.length > 0) {
      activeActionsTarget = 'reply'
      activeDeleteTarget = 'reply'
      activeDeleteId = id
      activeEditId = id
      relocateAction.hidden = true
      return
    }

    activeActionsTarget = 'parent'
    activeDeleteTarget = 'parent'
    activeDeleteId = comment.id
    activeEditId = comment.id
    relocateAction.hidden = false
  }

  const setActionsMenuOpen = (nextOpen: boolean, trigger?: HTMLButtonElement): void => {
    if (trigger) {
      activeActionsTrigger = trigger
      setActiveActionPayload(trigger)
    }
    isActionsMenuOpen = nextOpen
    actionsMenu.hidden = !nextOpen
    actionsTriggers.forEach(button => {
      if (button instanceof HTMLButtonElement) {
        button.setAttribute('aria-expanded', button === activeActionsTrigger && nextOpen ? 'true' : 'false')
      }
    })
    if (nextOpen) {
      positionActionsMenu()
    }
  }

  actionsTriggers.forEach(trigger => {
    if (!(trigger instanceof HTMLButtonElement)) {
      return
    }

    trigger.addEventListener('click', event => {
      event.preventDefault()
      event.stopPropagation()
      const isSameTrigger = activeActionsTrigger === trigger
      setActionsMenuOpen(!(isActionsMenuOpen && isSameTrigger), trigger)
    })
  })

  const editableElements = Array.from(queryRoot.querySelectorAll('.mk-comment-pin-popup__editable'))
  const editableMap = new Map<
    string,
    {
      target: 'parent' | 'reply'
      id: string
      canManage: boolean
      body: HTMLElement
      form: HTMLElement
      editTextarea: HTMLTextAreaElement
      editSubmitButton: HTMLButtonElement
      editCancelButton: HTMLButtonElement
    }
  >()

  editableElements.forEach(element => {
    if (!(element instanceof HTMLElement)) {
      return
    }
    const target = element.dataset.commentTarget
    const id = element.dataset.commentId
    const canManage = element.dataset.commentCanManage === 'true'
    const body = element.querySelector('.mk-comment-pin-popup__body')
    const form = element.querySelector('.mk-comment-pin-popup__edit')
    const editTextarea = element.querySelector('.mk-comment-pin-popup__edit-textarea')
    const editSubmitButton = element.querySelector('.mk-comment-pin-popup__edit-submit')
    const editCancelButton = element.querySelector('.mk-comment-pin-popup__edit-cancel')
    if (
      (target !== 'parent' && target !== 'reply') ||
      typeof id !== 'string' ||
      id.length === 0 ||
      !(body instanceof HTMLElement) ||
      !(form instanceof HTMLElement) ||
      !(editTextarea instanceof HTMLTextAreaElement) ||
      !(editSubmitButton instanceof HTMLButtonElement) ||
      !(editCancelButton instanceof HTMLButtonElement)
    ) {
      return
    }

    editableMap.set(`${target}:${id}`, {
      target,
      id,
      canManage,
      body,
      form,
      editTextarea,
      editSubmitButton,
      editCancelButton,
    })
  })

  const setEditing = (target: 'parent' | 'reply', id: string, enabled: boolean): void => {
    editableMap.forEach(editable => {
      const isActive = editable.target === target && editable.id === id && enabled
      editable.body.hidden = isActive
      editable.form.hidden = !isActive
      if (isActive) {
        editable.editTextarea.value = editable.body.textContent ?? ''
        editable.editSubmitButton.disabled = !editable.canManage || !hasInputValue(editable.editTextarea.value)
        editable.editTextarea.focus()
      }
    })
  }

  editableMap.forEach(editable => {
    editable.editSubmitButton.disabled = !editable.canManage || !hasInputValue(editable.editTextarea.value)
    editable.editTextarea.addEventListener('input', () => {
      editable.editSubmitButton.disabled = !editable.canManage || !hasInputValue(editable.editTextarea.value)
    })
    editable.editTextarea.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.isComposing || event.shiftKey) {
        return
      }
      event.preventDefault()
      editable.editSubmitButton.click()
    })

    editable.editSubmitButton.addEventListener('click', () => {
      if (!editable.canManage || !hasInputValue(editable.editTextarea.value)) {
        return
      }
      postCommentEdit(editable.target, editable.id, editable.editTextarea.value)
      closePopup()
    })

    editable.editCancelButton.addEventListener('click', () => {
      setEditing(editable.target, editable.id, false)
    })
  })

  editAction.addEventListener('click', event => {
    event.preventDefault()
    event.stopPropagation()
    if (!activeCanManage) {
      return
    }
    setActionsMenuOpen(false)
    setEditing(activeActionsTarget, activeEditId, true)
  })
  relocateAction.addEventListener('click', event => {
    event.preventDefault()
    event.stopPropagation()
    if (!activeCanManage || activeActionsTarget !== 'parent') {
      return
    }
    setActionsMenuOpen(false)
    postCommentRelocateStart(comment.id)
    closePopup()
  })
  deleteAction.addEventListener('click', event => {
    event.preventDefault()
    event.stopPropagation()
    if (!activeCanManage) {
      return
    }
    setActionsMenuOpen(false)
    const accepted = window.confirm(
      activeDeleteTarget === 'reply' ? t('comment.confirm.deleteReply') : t('comment.confirm.deleteCommentWithReplies'),
    )
    if (!accepted) {
      return
    }
    postCommentDelete(activeDeleteTarget, activeDeleteId)
    closePopup()
  })

  textarea.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || event.shiftKey) {
      return
    }

    event.preventDefault()
    submitButton.click()
  })
  const syncReplySubmitButtonState = (): void => {
    submitButton.disabled = !hasInputValue(textarea.value)
  }
  syncReplySubmitButtonState()
  textarea.addEventListener('input', syncReplySubmitButtonState)
  submitButton.addEventListener('click', () => {
    if (!hasInputValue(textarea.value)) {
      return
    }
    postCommentReply(comment.id, textarea.value)
    closePopup()
  })
  root.addEventListener('click', event => {
    if (!(event.target instanceof Node)) {
      return
    }
    const targetNode = event.target
    const clickedOnTrigger = Array.from(actionsTriggers).some(trigger => trigger.contains(targetNode))
    if (!clickedOnTrigger && !actionsMenu.contains(targetNode)) {
      setActionsMenuOpen(false)
    }
  })

  const hasFocusedCommentTextarea = (): boolean => {
    const activeElement = getDeepActiveElement()
    if (!(activeElement instanceof HTMLTextAreaElement)) {
      return false
    }
    if (!isNodeInsideHost(activeElement, root)) {
      return false
    }
    return (
      activeElement.classList.contains('mk-comment-pin-popup__textarea') ||
      activeElement.classList.contains('mk-comment-pin-popup__edit-textarea')
    )
  }

  let hadFocusedCommentTextareaOnPointerDown = false
  const handleDocumentPointerDown = (event: PointerEvent): void => {
    if (!root.isConnected) {
      cleanup()
      return
    }
    const targetNode = event.target
    if (!(targetNode instanceof Node)) {
      hadFocusedCommentTextareaOnPointerDown = false
      return
    }
    hadFocusedCommentTextareaOnPointerDown = hasFocusedCommentTextarea() && !isNodeInsideHost(targetNode, root)
  }

  const handleDocumentClick = (event: MouseEvent): void => {
    if (!root.isConnected) {
      cleanup()
      return
    }
    const targetNode = event.target
    if (!(targetNode instanceof Node)) {
      hadFocusedCommentTextareaOnPointerDown = false
      return
    }
    if (isNodeInsideHost(targetNode, root)) {
      hadFocusedCommentTextareaOnPointerDown = false
      return
    }
    const shouldCloseByFocusedTextarea = hadFocusedCommentTextareaOnPointerDown || hasFocusedCommentTextarea()
    hadFocusedCommentTextareaOnPointerDown = false
    if (!shouldCloseByFocusedTextarea) {
      return
    }
    closePopup()
  }

  document.addEventListener('pointerdown', handleDocumentPointerDown, true)
  document.addEventListener('click', handleDocumentClick, true)
  cleanupTasks.push(() => {
    document.removeEventListener('pointerdown', handleDocumentPointerDown, true)
    document.removeEventListener('click', handleDocumentClick, true)
  })
}
