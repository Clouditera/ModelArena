import React from 'react'
import { createRoot } from 'react-dom/client'
import NewTabApp from './App'
import '../../components/globals.css'

// 设置 tab 页图标：在扩展环境中用 chrome.runtime.getURL 获取绝对路径
;(function setFavicon() {
  const url = (typeof chrome !== 'undefined' && chrome.runtime?.getURL)
    ? chrome.runtime.getURL('icons/icon-48.png')
    : '/icons/icon-48.png'
  let link = document.querySelector<HTMLLinkElement>("link[rel='icon']")
  if (!link) {
    link = document.createElement('link')
    document.head.appendChild(link)
  }
  link.rel = 'icon'
  link.type = 'image/png'
  link.href = url
})()

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <NewTabApp />
  </React.StrictMode>
)
