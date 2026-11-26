import { useState, type InputHTMLAttributes } from 'react'
import { Icon } from './icons'
import { icons } from './iconPaths'
import { inputCls } from './ui'

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>

export function PasswordInput(props: PasswordInputProps) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <input {...props} type={visible ? 'text' : 'password'} className={`${inputCls} pr-12 ${props.className ?? ''}`} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        aria-pressed={visible}
        className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-200/60 hover:text-ink"
      >
        <Icon className="h-5 w-5">{visible ? icons.eyeOff : icons.eye}</Icon>
      </button>
    </div>
  )
}
