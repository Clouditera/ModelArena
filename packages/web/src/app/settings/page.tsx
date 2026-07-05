'use client'

import React from 'react'
import { useRouter } from 'next/navigation'
import { SettingsPage } from '@model-arena/shared-ui'
import { webRuntime } from '@/lib/runtime'

export default function SettingsPageRoute() {
  const router = useRouter()
  return <SettingsPage onBack={() => router.push('/')} runtime={webRuntime} />
}
