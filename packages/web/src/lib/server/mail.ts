import nodemailer from 'nodemailer'
import type { Transporter } from 'nodemailer'

/**
 * SMTP 邮件发送(默认走阿里企业邮 smtp.qiye.aliyun.com:465 SMTPS)
 * 生产密码放在 .env,不入库。
 */

const SMTP_HOST       = process.env.SMTP_HOST ?? 'smtp.qiye.aliyun.com'
const SMTP_PORT       = Number(process.env.SMTP_PORT ?? 465)
const SMTP_SECURE     = (process.env.SMTP_SECURE ?? 'true') === 'true'  // 465 → true;587 → false(STARTTLS)
const SMTP_USER       = process.env.SMTP_USER ?? ''
const SMTP_PASS       = process.env.SMTP_PASS ?? ''
const SMTP_FROM_EMAIL = process.env.SMTP_FROM_EMAIL ?? SMTP_USER
const SMTP_FROM_NAME  = process.env.SMTP_FROM_NAME ?? 'ModelArena'
const DEV_MODE        = process.env.MAIL_DEV_MODE === 'true'

let transporter: Transporter | null = null
function getTransporter(): Transporter | null {
  if (!SMTP_USER || !SMTP_PASS) return null
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_SECURE,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    })
  }
  return transporter
}

/**
 * 发送邮箱验证码。
 * - MAIL_DEV_MODE=true 或未配置 SMTP_USER/SMTP_PASS:验证码打印到服务器日志,不真发
 * - 否则通过 SMTP 发送
 */
export async function sendVerificationCode(email: string, code: string, purpose: 'register' | 'reset'): Promise<{ ok: boolean; error?: string }> {
  const subject = purpose === 'register' ? 'ModelArena 注册验证码' : 'ModelArena 密码找回验证码'
  const html = renderCodeEmail(code, purpose)

  if (DEV_MODE || !SMTP_USER || !SMTP_PASS) {
    console.log(`[mail:dev] to=${email} purpose=${purpose} code=${code}`)
    return { ok: true }
  }

  const t = getTransporter()
  if (!t) return { ok: false, error: 'SMTP 未配置' }

  try {
    const info = await t.sendMail({
      from: { name: SMTP_FROM_NAME, address: SMTP_FROM_EMAIL },
      to: email,
      subject,
      html,
    })
    if (info.rejected?.length) {
      return { ok: false, error: `目标邮箱被拒收:${info.rejected.join(',')}` }
    }
    return { ok: true }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

function renderCodeEmail(code: string, purpose: 'register' | 'reset'): string {
  const action = purpose === 'register' ? '完成注册' : '重置密码'
  return `
<!doctype html>
<html>
<body style="font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif;background:#f6f7fb;padding:32px 0;margin:0">
  <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(15,22,38,.08)">
    <div style="padding:24px 28px;background:linear-gradient(180deg,#f7f8fc,#fff);border-bottom:1px solid #eceef4">
      <div style="font-size:16px;font-weight:700;color:#0f1626">ModelArena</div>
    </div>
    <div style="padding:28px">
      <div style="font-size:15px;color:#2b3352;line-height:1.7">
        你好,
      </div>
      <div style="margin-top:12px;font-size:14px;color:#2b3352;line-height:1.7">
        你正在${action}。请在页面输入下方验证码完成操作:
      </div>
      <div style="margin:24px 0;padding:18px 20px;background:#f7f9ff;border:1px dashed #c8d3ff;border-radius:10px;font-size:28px;letter-spacing:6px;font-weight:700;color:#2f5bff;text-align:center;font-family:'JetBrains Mono',monospace">
        ${code}
      </div>
      <div style="font-size:12.5px;color:#6b7385;line-height:1.6">
        验证码 10 分钟内有效,请勿泄露给他人。若非本人操作请忽略此邮件。
      </div>
    </div>
    <div style="padding:14px 28px;background:#fafbfd;color:#9ca3b0;font-size:11.5px;border-top:1px solid #eceef4">
      本邮件由系统自动发送,请勿直接回复。
    </div>
  </div>
</body>
</html>
`.trim()
}
