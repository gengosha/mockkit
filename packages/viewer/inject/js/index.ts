import bootstrapIconsCss from 'bootstrap-icons/font/bootstrap-icons.css?inline'
import { createCommentController } from './comment'
import { resolveLocaleFromBrowser, setLocale } from './i18n'
import { createInspectorController } from './inspector'
import { createNoteController } from './pin'
import {
  initializeInjectRuntime,
  registerCommentPopupOpener,
  registerCommentRelocateTargetSetter,
  registerCommentsSetter,
  registerCommentVisibilityScopeSetter,
  registerCommentVisibilitySetter,
  registerDevNotePopupOpener,
  registerDevNotesGetter,
  registerInspectorModeSetter,
  registerLocaleSetter,
  registerNoteVisibilitySetter,
} from './runtime'

const inspectorController = createInspectorController()
const commentController = createCommentController()
const noteController = createNoteController()

ensureBootstrapIcons()
initializeInjectRuntime()
registerInspectorModeSetter(inspectorController.setInspectorMode)
registerCommentRelocateTargetSetter(inspectorController.setCommentRelocateTarget)
registerCommentsSetter(commentController.setComments)
registerCommentPopupOpener(commentController.openCommentPopup)
registerCommentVisibilitySetter(commentController.setCommentVisibility)
registerCommentVisibilityScopeSetter(commentController.setCommentVisibilityScope)
registerNoteVisibilitySetter(noteController.setNoteVisibility)
registerDevNotesGetter(noteController.listDevNotes)
registerDevNotePopupOpener(noteController.openDevNotePopup)
registerLocaleSetter(setLocale)
setLocale(resolveLocaleFromBrowser())

function ensureBootstrapIcons(): void {
  const bootstrapIconsStyleId = 'mockkit-bootstrap-icons-style'
  if (document.getElementById(bootstrapIconsStyleId)) {
    return
  }

  const styleElement = document.createElement('style')
  styleElement.id = bootstrapIconsStyleId
  styleElement.textContent = bootstrapIconsCss
  document.head.appendChild(styleElement)
}
