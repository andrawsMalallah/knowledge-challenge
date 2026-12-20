export interface ConfirmationOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Paints the confirm button red: only for confirms that delete a match for good. */
  danger?: boolean;
}
export interface ConfirmationHandle {
  ask(options: ConfirmationOptions): Promise<boolean>;
  dismiss(): void;
}
