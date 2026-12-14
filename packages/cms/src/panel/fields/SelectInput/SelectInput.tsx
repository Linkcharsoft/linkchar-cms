'use client'
import { useField } from 'formik'
import { Dropdown } from 'primereact/dropdown'
import { MultiSelect } from 'primereact/multiselect'
import { useT } from '../../client/context'
import InputContainer from '../../primitives/InputContainer/InputContainer'
import { describedBy, errorId, fieldId, useFieldError, useFieldLabel, useText } from '../fieldUtils'
import { useLocaleNote } from '../LocaleNote/LocaleNote'
import SelectCards from './SelectCards'
import type { MultiSelectField, SelectField } from '../../../core/fields'

interface Props {
  name: string
  field: SelectField | MultiSelectField
}

const SelectInput = ({ name, field }: Props) => {
  const { t } = useT()
  const text = useText()
  const label = useFieldLabel()
  const [{ value }, , { setValue, setTouched }] = useField<string | string[] | null>(name)
  const error = useFieldError(name)
  const id = fieldId(name)
  const languages = useLocaleNote(name, field)

  if (field.kind === 'select' && field.display === 'cards') {
    return (
      <InputContainer label={label(field)} htmlFor={id} error={error} help={text(field.help)} badge={languages.badge}>
        <SelectCards
          id={id}
          name={name}
          options={field.options}
          value={typeof value === 'string' ? value : null}
          label={t('fields.cards', { label: text(field.label) })}
          invalid={!!error}
          describedBy={describedBy(name, field)}
          text={option => text(option.label)}
          onChange={next => {
            setValue(next, false)
            setTouched(true, true)
          }}
        />
      </InputContainer>
    )
  }

  const common = {
    inputId: id,
    name,
    options: field.options.map(option => ({ value: option.value, label: text(option.label) })),
    invalid: !!error,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy(name, field, error && errorId(name)),
    className: 'w-full'
  }

  return (
    <InputContainer label={label(field)} htmlFor={id} error={error} help={text(field.help)} badge={languages.badge}>
      {field.kind === 'multiSelect' ? (
        <MultiSelect
          {...common}
          value={Array.isArray(value) ? value : []}
          display='chip'
          placeholder={t('fields.chooseMany')}
          selectionLimit={field.max}
          pt={{ headerCheckbox: { input: { 'aria-label': t('fields.allOptions') } } }}
          onChange={event => {
            setValue(event.value ?? [], true)
            setTouched(true, false)
          }}
        />
      ) : (
        <Dropdown
          {...common}
          value={value}
          placeholder={t('fields.chooseOne')}
          showClear={!field.required}
          onChange={event => {
            setValue(event.value ?? null, true)
            setTouched(true, false)
          }}
        />
      )}
    </InputContainer>
  )
}

export default SelectInput
