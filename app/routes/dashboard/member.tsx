import {
  BarbellIcon,
  BowlFoodIcon,
  ClipboardTextIcon,
  PersonSimpleRunIcon,
  PersonSimpleTaiChiIcon,
  UserCircleIcon,
} from "@phosphor-icons/react"
import { Link, useLoaderData, useOutletContext } from "react-router"

import type { Route } from "./+types/member"
import { NutritionTargetSummary } from "~/components/nutrition-target-summary"
import { TodayTrainingCard } from "~/components/today-training-card"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import { UserAvatar } from "~/components/user-avatar"
import { requireRole, type SessionUser } from "~/lib/auth.server"
import { getMemberNutritionTarget } from "../../../models/nutrition.server"
import { getTodayTrainingForMember } from "../../../models/today-training.server"

const memberSections = [
  {
    icon: ClipboardTextIcon,
    title: "Coaching",
    description: "Training week planner and upcoming sessions with your coach.",
    href: "/dashboard/member/coaching",
    cta: "Open coaching",
  },
  {
    icon: BowlFoodIcon,
    title: "Nutrition",
    description: "Calculate TDEE and set daily macro nutrient targets.",
    href: "/dashboard/member/nutrition",
    cta: "Open nutrition",
  },
  {
    icon: BarbellIcon,
    title: "Strength Trends",
    description: "View your strength trends over time.",
    href: "/dashboard/member/trends",
    cta: "View strength trends",
  },
  // {
  //   icon: PersonSimpleTaiChiIcon,
  //   title: "Corrective Protocol",
  //   description: "Stability, mobility, and activation work from your coach.",
  //   href: "/dashboard/member/correctives",
  //   cta: "View correctives",
  // },
  {
    icon: PersonSimpleRunIcon,
    title: "Body Composition",
    description: "Track InBody scans and body composition over time.",
    href: "/dashboard/member/composition",
    cta: "View body composition",
  },
  {
    icon: UserCircleIcon,
    title: "Profile",
    description: "Update your fitness goals and registration details.",
    href: "/dashboard/member/profile",
    cta: "Edit profile",
  },
] as const

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireRole(request, "member")
  const [nutritionTarget, todayTraining] = await Promise.all([
    getMemberNutritionTarget(user.id),
    getTodayTrainingForMember(user.id, new Date()),
  ])

  return { nutritionTarget, todayTraining }
}

export default function MemberDashboard() {
  const { user } = useOutletContext<{ user: SessionUser }>()
  const { nutritionTarget, todayTraining } = useLoaderData<typeof loader>()

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4">
        <UserAvatar
          src={user.avatarUrl}
          alt={`${user.firstName} ${user.lastName}`}
          className="size-14"
          iconClassName="size-14"
        />
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            Welcome back, {user.firstName}
          </h1>
          <p className="mt-2 text-muted-foreground">
            Your training hub for upcoming workouts, history, and progress.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <TodayTrainingCard
          item={todayTraining}
          getWorkoutHref={(workoutId) =>
            `/dashboard/member/workouts/${workoutId}`
          }
          emptyTitle="No session or workout today"
          emptyDescription="When your coach schedules a session or assigns a workout for today, it will show up here."
        />

        {memberSections.map((section) => {
          const isNutrition = section.title === "Nutrition"

          return (
            <Link
              key={section.title}
              to={section.href}
              className="rounded-xl transition-colors hover:bg-muted/30"
            >
              <Card className="h-full transition-colors hover:border-primary/40">
                <CardHeader>
                  <section.icon className="size-5 text-primary" />
                  <CardTitle className="text-lg">{section.title}</CardTitle>
                  <CardDescription>
                    {isNutrition && nutritionTarget
                      ? "Your saved daily calorie and macro targets."
                      : section.description}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {isNutrition ? (
                    <NutritionTargetSummary target={nutritionTarget} />
                  ) : (
                    <p className="text-xs font-medium text-primary">
                      {section.cta}
                    </p>
                  )}
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
