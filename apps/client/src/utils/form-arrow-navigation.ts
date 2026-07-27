import type { KeyboardEvent } from 'react';

const FORM_FIELD_SELECTOR = [
  'input:not([type="hidden"]):not([disabled])',
  'textarea:not([disabled])',
  '[role="combobox"]:not([aria-disabled="true"])',
].join(',');

export const handleFormArrowNavigation = (
  event: KeyboardEvent<HTMLFormElement>,
): void => {
  if (
    (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  ) {
    return;
  }

  const currentField = event.target as HTMLElement;
  const currentFormItem = currentField.closest('.ant-form-item');

  if (!currentFormItem) {
    return;
  }

  const formItems = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>('.ant-form-item'),
  );

  const navigableFields = formItems
    .map((formItem) =>
      formItem.querySelector<HTMLElement>(FORM_FIELD_SELECTOR),
    )
    .filter(
      (field): field is HTMLElement =>
        field !== null && field.getClientRects().length > 0,
    );

  const currentIndex = navigableFields.findIndex(
    (field) => field.closest('.ant-form-item') === currentFormItem,
  );

  if (currentIndex === -1) {
    return;
  }

  const direction = event.key === 'ArrowDown' ? 1 : -1;
  const nextField = navigableFields[currentIndex + direction];

  if (!nextField) {
    return;
  }

  event.preventDefault();
  nextField.focus();
};
