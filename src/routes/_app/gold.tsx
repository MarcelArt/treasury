import { createFileRoute } from '@tanstack/react-router'
import { GoldScreen } from '#/features/gold/GoldScreen'

export const Route = createFileRoute('/_app/gold')({ component: GoldScreen })
