import { html, type TemplateResult } from 'lit-html'
import type { CommentPinPayload } from '../../../src/types/comment-pin-payload'
import { t } from '../i18n'
import { formatCreatedAt, getCommentInitial, resolveAvatarUrl } from './template-utils'

function buildCommentPinInnerTemplate(comment: CommentPinPayload): TemplateResult {
  const avatarUrl = resolveAvatarUrl(comment.avatarUrl)
  const initial = getCommentInitial(comment.name)
  if (!avatarUrl) {
    return html`<span class="mk-comment-pin__label">${initial}</span>`
  }

  return html`
    <img
      class="mk-comment-pin__avatar"
      src=${avatarUrl}
      alt=${comment.name}
      loading="lazy"
      decoding="async"
      referrerpolicy="no-referrer"
      @error=${(event: Event) => {
        const image = event.currentTarget
        if (!(image instanceof HTMLImageElement)) {
          return
        }
        image.hidden = true
        const fallbackLabel = image.nextElementSibling
        if (fallbackLabel instanceof HTMLElement) {
          fallbackLabel.hidden = false
        }
      }}
    />
    <span class="mk-comment-pin__label" hidden>${initial}</span>
  `
}

function appendCommentPinContent(pin: HTMLDivElement, comment: CommentPinPayload): void {
  const avatarUrl = resolveAvatarUrl(comment.avatarUrl)
  const label = document.createElement('span')
  label.className = 'mk-comment-pin__label'
  label.textContent = getCommentInitial(comment.name)
  if (!avatarUrl) {
    pin.appendChild(label)
    return
  }

  const avatar = document.createElement('img')
  avatar.className = 'mk-comment-pin__avatar'
  avatar.src = avatarUrl
  avatar.alt = comment.name
  avatar.loading = 'lazy'
  avatar.decoding = 'async'
  avatar.referrerPolicy = 'no-referrer'
  label.hidden = true
  avatar.addEventListener('error', () => {
    avatar.hidden = true
    label.hidden = false
  })
  pin.appendChild(avatar)
  pin.appendChild(label)
}

export function createCommentPin(comment: CommentPinPayload, isSelectorFallback: boolean): HTMLDivElement {
  const pin = document.createElement('div')
  pin.className = 'mk-comment-pin'
  pin.setAttribute('data-mockkit-comment-pin', 'true')
  pin.setAttribute('data-mockkit-inspector-ui', 'true')
  pin.setAttribute('role', 'button')
  pin.setAttribute('tabindex', '0')
  pin.setAttribute('data-comment-id', comment.id)
  pin.style.setProperty('--mk-comment-pin-color', comment.color)
  if (comment.isPastVersion) {
    pin.setAttribute('data-mockkit-comment-past-version', 'true')
  }
  if (comment.isResolved) {
    pin.setAttribute('data-mockkit-comment-resolved', 'true')
  }
  if (isSelectorFallback) {
    pin.setAttribute('data-mockkit-selector-fallback', 'true')
  }
  appendCommentPinContent(pin, comment)
  return pin
}

export function buildCommentPinTemplate(comment: CommentPinPayload): TemplateResult {
  return html`
    <div
      class="mk-comment-pin"
      data-mockkit-comment-pin="true"
      data-mockkit-inspector-ui="true"
      role="button"
      tabindex="0"
      data-comment-id=${comment.id}
      data-mockkit-comment-past-version=${comment.isPastVersion ? 'true' : 'false'}
      data-mockkit-comment-resolved=${comment.isResolved ? 'true' : 'false'}
      style=${`--mk-comment-pin-color: ${comment.color};`}
    >
      ${buildCommentPinInnerTemplate(comment)}
    </div>
  `
}

export function buildCommentPopupTemplate(comment: CommentPinPayload, isSelectorFallback: boolean): TemplateResult {
  const replies = [...(Array.isArray(comment.replies) ? comment.replies : [])].sort((a, b) => {
    const aTime = Date.parse(a.createdAt)
    const bTime = Date.parse(b.createdAt)
    if (Number.isNaN(aTime) || Number.isNaN(bTime)) {
      return a.createdAt.localeCompare(b.createdAt)
    }
    return aTime - bTime
  })
  const warningMessage = comment.isPastVersion
    ? t('comment.warning.pastVersion')
    : isSelectorFallback
      ? t('comment.warning.misaligned')
      : null

  return html`
    <div class="mk-comment-pin-popup" data-mockkit-inspector-ui="true">
      <div class="mk-comment-pin-popup__actionBar">
        <button
          class="mk-comment-pin-popup__resolve"
          type="button"
          title=${comment.isResolved ? t('comment.actions.unresolve') : t('comment.actions.resolve')}
          aria-label=${comment.isResolved ? t('comment.actions.unresolve') : t('comment.actions.resolve')}
          aria-pressed=${comment.isResolved ? 'true' : 'false'}
          ?disabled=${!comment.canResolve}
        >
          <i class="bi bi-check-circle" aria-hidden="true"></i>
        </button>
        <button
          class="mk-comment-pin-popup__actions-trigger"
          type="button"
          title=${t('comment.actions.comment')}
          aria-label=${t('comment.actions.comment')}
          aria-expanded="false"
          data-comment-target="parent"
          data-comment-id=${comment.id}
          data-comment-can-manage=${comment.canManage ? 'true' : 'false'}
        >
          <svg
            class="mk-comment-pin-popup__actions-icon"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            width="16"
            height="16"
            aria-hidden="true"
            focusable="false"
          >
            <circle cx="12" cy="5" r="1.8"></circle>
            <circle cx="12" cy="12" r="1.8"></circle>
            <circle cx="12" cy="19" r="1.8"></circle>
          </svg>
        </button>
      </div>
      <div class="mk-comment-pin-popup__scrollable">
        ${warningMessage ? html`<p class="mk-comment-pin-popup__warning">${warningMessage}</p>` : null}
        <div class="mk-comment-pin-popup__meta">
          <span class="mk-comment-pin-popup__meta-text">${comment.name} ${formatCreatedAt(comment.createdAt)}</span>
        </div>
        <div
          class="mk-comment-pin-popup__editable"
          data-comment-target="parent"
          data-comment-id=${comment.id}
          data-comment-can-manage=${comment.canManage ? 'true' : 'false'}
        >
          <p class="mk-comment-pin-popup__body">${comment.content}</p>
          <div class="mk-comment-pin-popup__edit" hidden>
            <div class="mk-comment-pin-popup__field">
              <textarea class="mk-comment-pin-popup__edit-textarea mk-ui-textarea" rows="2">
${comment.content}</textarea
              >
              <div class="mk-comment-pin-popup__field-actions">
                <button
                  class="mk-comment-pin-popup__icon-button mk-comment-pin-popup__icon-button--cancel mk-comment-pin-popup__edit-cancel"
                  type="button"
                  title=${t('common.cancel')}
                  aria-label=${t('common.cancel')}
                >
                  <i class="bi bi-x-lg" aria-hidden="true"></i>
                </button>
                <button
                  class="mk-comment-pin-popup__icon-button mk-comment-pin-popup__icon-button--confirm mk-comment-pin-popup__edit-submit"
                  type="button"
                  title=${t('comment.actions.edit')}
                  aria-label=${t('comment.actions.edit')}
                >
                  <i class="bi bi-check2" aria-hidden="true"></i>
                </button>
              </div>
            </div>
          </div>
        </div>
        ${replies.length > 0
          ? html`
              <div class="mk-comment-pin-popup__replies">
                ${replies.map(
                  reply => html`
                    <div class="mk-comment-pin-popup__reply">
                      <div class="mk-comment-pin-popup__reply-meta">
                        <span class="mk-comment-pin-popup__reply-meta-text">
                          ${reply.name} ${formatCreatedAt(reply.createdAt)}
                        </span>
                        <div class="mk-comment-pin-popup__actions">
                          <button
                            class="mk-comment-pin-popup__actions-trigger"
                            type="button"
                            aria-label=${t('comment.actions.reply')}
                            aria-expanded="false"
                            data-comment-target="reply"
                            data-comment-id=${reply.id}
                            data-comment-can-manage=${reply.canManage ? 'true' : 'false'}
                          >
                            <svg
                              class="mk-comment-pin-popup__actions-icon"
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 24 24"
                              width="16"
                              height="16"
                              aria-hidden="true"
                              focusable="false"
                            >
                              <circle cx="12" cy="5" r="1.8"></circle>
                              <circle cx="12" cy="12" r="1.8"></circle>
                              <circle cx="12" cy="19" r="1.8"></circle>
                            </svg>
                          </button>
                        </div>
                      </div>
                      <div
                        class="mk-comment-pin-popup__editable"
                        data-comment-target="reply"
                        data-comment-id=${reply.id}
                        data-comment-can-manage=${reply.canManage ? 'true' : 'false'}
                      >
                        <p class="mk-comment-pin-popup__body">${reply.content}</p>
                        <div class="mk-comment-pin-popup__edit" hidden>
                          <div class="mk-comment-pin-popup__field">
                            <textarea class="mk-comment-pin-popup__edit-textarea mk-ui-textarea" rows="2">
                              ${reply.content}
                            </textarea
                            >
                            <div class="mk-comment-pin-popup__field-actions">
                              <button
                                class="mk-comment-pin-popup__icon-button mk-comment-pin-popup__icon-button--cancel mk-comment-pin-popup__edit-cancel"
                                type="button"
                                title=${t('common.cancel')}
                                aria-label=${t('common.cancel')}
                              >
                                <i class="bi bi-x-lg" aria-hidden="true"></i>
                              </button>
                              <button
                                class="mk-comment-pin-popup__icon-button mk-comment-pin-popup__icon-button--confirm mk-comment-pin-popup__edit-submit"
                                type="button"
                                title=${t('comment.actions.edit')}
                                aria-label=${t('comment.actions.edit')}
                              >
                                <i class="bi bi-check2" aria-hidden="true"></i>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  `,
                )}
              </div>
            `
          : null}
      </div>
      <div class="mk-comment-pin-popup__composer">
        <div class="mk-comment-pin-popup__field">
          <textarea
            class="mk-comment-pin-popup__textarea mk-ui-textarea"
            placeholder=${t('comment.replyPlaceholder')}
            rows="2"
          ></textarea>
          <div class="mk-comment-pin-popup__field-actions">
            <button
              class="mk-comment-pin-popup__icon-button mk-comment-pin-popup__icon-button--confirm mk-comment-pin-popup__submit"
              type="button"
              title=${t('common.send')}
              aria-label=${t('common.send')}
            >
              <i class="bi bi-check2" aria-hidden="true"></i>
            </button>
          </div>
        </div>
      </div>
      <div class="mk-comment-pin-popup__actions-menu" hidden>
        <button class="mk-comment-pin-popup__actions-item" data-action="edit" type="button">
          ${t('comment.actions.edit')}
        </button>
        <button class="mk-comment-pin-popup__actions-item" data-action="relocate" type="button">
          ${t('comment.actions.relocate')}
        </button>
        <button class="mk-comment-pin-popup__actions-item" data-action="delete" type="button">
          ${t('comment.actions.delete')}
        </button>
      </div>
    </div>
  `
}
