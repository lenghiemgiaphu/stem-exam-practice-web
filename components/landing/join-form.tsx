'use client'

import { useState } from 'react'
import { appHref } from '@/lib/app-href'

export function JoinForm() {
  const [val, setVal] = useState('')
  const [err, setErr] = useState('')
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^\d{6}$/.test(val)) {
      setErr('Mã phòng gồm đúng 6 chữ số.')
      return
    }
    window.location.href = appHref(`live/join/${val}`)
  }
  return (
    <form onSubmit={submit} noValidate aria-label="Nhập mã phòng để tham gia">
      <div className="ln-join">
        <label htmlFor="join-code" className="ln-sr">
          Mã phòng 6 chữ số
        </label>
        <input
          id="join-code"
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
          placeholder="000000"
          value={val}
          aria-invalid={!!err}
          aria-describedby="join-err"
          onChange={(e) => {
            setVal(e.target.value.replace(/\D/g, '').slice(0, 6))
            setErr('')
          }}
        />
        <button type="submit" className="ln-btn ln-btn-lg ln-btn-chalk">
          Vào phòng
        </button>
      </div>
      <p id="join-err" className="ln-err" role="alert">
        {err}
      </p>
    </form>
  )
}
