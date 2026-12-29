import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react'

export type FoodLoopStatus =
  | 'OPEN'
  | 'RESERVED'
  | 'CONFIRMED'
  | 'COMPLETED'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'NO_SHOW'
  | 'DISPUTE_PENDING'

const statusLabels: Record<FoodLoopStatus, string> = {
  OPEN: 'Open',
  RESERVED: 'Reserved',
  CONFIRMED: 'Confirmed',
  COMPLETED: 'Completed',
  EXPIRED: 'Expired',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No-show',
  DISPUTE_PENDING: 'Dispute pending',
}

const statusStyleNames: Record<FoodLoopStatus, string> = {
  OPEN: 'open',
  RESERVED: 'reserved',
  CONFIRMED: 'confirmed',
  COMPLETED: 'completed',
  EXPIRED: 'expired',
  CANCELLED: 'cancelled',
  NO_SHOW: 'noshow',
  DISPUTE_PENDING: 'dispute',
}

export type StatusBadgeProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children'> & {
  status: FoodLoopStatus
}

export function StatusBadge({ status, className = '', ...props }: StatusBadgeProps) {
  return (
    <span
      className={`badge badge-${status} ui-status-badge ui-status-badge--${statusStyleNames[status]} ${className}`.trim()}
      {...props}
    >
      <span className="ui-status-badge__dot" aria-hidden="true" />
      {statusLabels[status]}
    </span>
  )
}

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'icon'

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
}

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  const legacyVariant =
    variant === 'secondary'
      ? 'btn-outline'
      : variant === 'danger'
        ? 'btn-danger'
        : variant === 'icon'
          ? 'btn-icon'
          : 'btn-primary'

  return (
    <button
      type={type}
      className={`btn ${legacyVariant} ui-button ui-button--${variant} ${className}`.trim()}
      {...props}
    />
  )
}

export type CardProps = HTMLAttributes<HTMLElement> & {
  title?: ReactNode
  description?: ReactNode
}

export function Card({
  title,
  description,
  className = '',
  children,
  ...props
}: CardProps) {
  return (
    <section className={`card ui-card ${className}`.trim()} {...props}>
      {(title || description) && (
        <header className="ui-card__header">
          {title && <h2 className="ui-card__title">{title}</h2>}
          {description && <p className="ui-card__description">{description}</p>}
        </header>
      )}
      {children}
    </section>
  )
}

export type AlertVariant = 'info' | 'warning' | 'error' | 'success'

export type AlertProps = Omit<HTMLAttributes<HTMLDivElement>, 'title'> & {
  variant?: AlertVariant
  title?: ReactNode
  children: ReactNode
}

const alertSymbols: Record<AlertVariant, string> = {
  info: 'i',
  warning: '!',
  error: '!',
  success: '✓',
}

export function Alert({
  variant = 'info',
  title,
  className = '',
  children,
  ...props
}: AlertProps) {
  return (
    <div
      className={`ui-alert ui-alert--${variant} ${className}`.trim()}
      role={variant === 'error' ? 'alert' : 'status'}
      aria-live={variant === 'error' || variant === 'warning' ? 'assertive' : 'polite'}
      {...props}
    >
      <span className="ui-alert__icon" aria-hidden="true">
        {alertSymbols[variant]}
      </span>
      <span className="ui-alert__content">
        {title && <span className="ui-alert__title">{title}</span>}
        {children}
      </span>
    </div>
  )
}

type FieldProps = {
  id?: string
  label: ReactNode
  helperText?: ReactNode
  error?: ReactNode
}

export type TextFieldProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'id' | 'aria-invalid' | 'aria-describedby'
> &
  FieldProps

export function TextField({
  id,
  label,
  helperText,
  error,
  className = '',
  ...inputProps
}: TextFieldProps) {
  const generatedId = useId()
  const controlId = id ?? generatedId
  const helperId = helperText ? `${controlId}-helper` : undefined
  const errorId = error ? `${controlId}-error` : undefined
  const describedBy = [helperId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className="ui-field">
      <label className="ui-field__label" htmlFor={controlId}>
        {label}
      </label>
      <input
        {...inputProps}
        id={controlId}
        className={`ui-field__control ${className}`.trim()}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
      />
      {helperText && (
        <span className="ui-field__helper" id={helperId}>
          {helperText}
        </span>
      )}
      {error && (
        <span className="ui-field__error" id={errorId}>
          {error}
        </span>
      )}
    </div>
  )
}

export type SelectProps = Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  'id' | 'aria-invalid' | 'aria-describedby'
> &
  FieldProps

export function Select({
  id,
  label,
  helperText,
  error,
  className = '',
  children,
  ...selectProps
}: SelectProps) {
  const generatedId = useId()
  const controlId = id ?? generatedId
  const helperId = helperText ? `${controlId}-helper` : undefined
  const errorId = error ? `${controlId}-error` : undefined
  const describedBy = [helperId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className="ui-field">
      <label className="ui-field__label" htmlFor={controlId}>
        {label}
      </label>
      <select
        {...selectProps}
        id={controlId}
        className={`ui-field__control ${className}`.trim()}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
      >
        {children}
      </select>
      {helperText && (
        <span className="ui-field__helper" id={helperId}>
          {helperText}
        </span>
      )}
      {error && (
        <span className="ui-field__error" id={errorId}>
          {error}
        </span>
      )}
    </div>
  )
}

export type ModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  closeLabel?: string
  className?: string
}

const focusableElements =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  closeLabel = 'Close dialog',
  className = '',
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const onOpenChangeRef = useRef(onOpenChange)

  useEffect(() => {
    onOpenChangeRef.current = onOpenChange
  }, [onOpenChange])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || !open) return

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    if (!dialog.open) dialog.showModal()

    const initialFocus =
      dialog.querySelector<HTMLElement>('[autofocus]') ??
      dialog.querySelector<HTMLElement>(focusableElements) ??
      dialog
    initialFocus.focus({ preventScroll: true })

    return () => {
      if (dialog.open) dialog.close()
      if (previouslyFocused?.isConnected) {
        previouslyFocused.focus({ preventScroll: true })
      }
    }
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      className={`ui-modal ${className}`.trim()}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          onOpenChangeRef.current(false)
        }
      }}
      onCancel={(event) => {
        event.preventDefault()
        onOpenChangeRef.current(false)
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onOpenChangeRef.current(false)
      }}
    >
      <header className="ui-modal__header">
        <div className="ui-modal__heading">
          <h2 className="ui-modal__title" id={titleId}>
            {title}
          </h2>
          {description && (
            <p className="ui-modal__description" id={descriptionId}>
              {description}
            </p>
          )}
        </div>
        <button
          type="button"
          className="ui-modal__close"
          aria-label={closeLabel}
          onClick={() => onOpenChangeRef.current(false)}
        >
          <span aria-hidden="true">×</span>
        </button>
      </header>
      <div className="ui-modal__body">{children}</div>
    </dialog>
  )
}

export type EmptyStateProps = {
  title: ReactNode
  description?: ReactNode
  icon?: ReactNode
  action?: ReactNode
  className?: string
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <section className={`ui-empty-state ${className}`.trim()}>
      {icon && (
        <span className="ui-empty-state__icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <h2 className="ui-empty-state__title">{title}</h2>
      {description && <p className="ui-empty-state__description">{description}</p>}
      {action && <div className="ui-empty-state__action">{action}</div>}
    </section>
  )
}
