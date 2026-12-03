import { redirect } from "react-router"

import { getSession } from "~/lib/sessions"
import type { SignInRole } from "~/lib/sign-in"
import { getUserById } from "../../models/user.server"

export type SessionUser = {
  id: string
  role: SignInRole
  firstName: string
  lastName: string
  email: string
  avatarUrl: string | null
  timeZone: string | null
  approvedCoach: boolean
  admin: boolean
}

export async function getSessionUser(
  request: Request
): Promise<SessionUser | null> {
  const session = await getSession(request.headers.get("cookie"))
  const userId = session.get("userId")
  const role = session.get("role")

  if (typeof userId !== "string" || (role !== "coach" && role !== "member")) {
    return null
  }

  const users = await getUserById(userId)
  const user = users[0]

  if (!user?.id) {
    return null
  }

  return {
    id: user.id,
    role: user.role,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    avatarUrl: user.avatarUrl ?? null,
    timeZone: user.timeZone ?? null,
    approvedCoach: user.approvedCoach,
    admin: user.admin,
  }
}

export function getSignInUrl(request: Request): string {
  const url = new URL(request.url)
  const redirectTo = `${url.pathname}${url.search}`

  if (redirectTo === "/sign-in" || redirectTo.startsWith("/sign-in?")) {
    return "/sign-in"
  }

  return `/sign-in?redirectTo=${encodeURIComponent(redirectTo)}`
}

export async function requireUser(request: Request): Promise<SessionUser> {
  const user = await getSessionUser(request)

  if (!user) {
    throw redirect(getSignInUrl(request))
  }

  return user
}

export async function requireRole(
  request: Request,
  role: SignInRole
): Promise<SessionUser> {
  const user = await requireUser(request)

  if (user.role !== role) {
    throw redirect(`/dashboard/${user.role}`)
  }

  return user
}

export async function requireApprovedCoach(
  request: Request
): Promise<SessionUser> {
  const user = await requireRole(request, "coach")

  if (!user.approvedCoach) {
    throw redirect("/pending-approval")
  }

  return user
}
