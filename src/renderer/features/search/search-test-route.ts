import { createRoute, type AnyRootRoute } from "@tanstack/react-router"
import { Schema } from "effect"
import { SearchPage } from "./search-page"
import { SearchParams } from "./search-params"

// The search page's route, as src/renderer/routes/_app/search.tsx declares it,
// for a test's router.
export const searchTestRoute = <Root extends AnyRootRoute>(rootRoute: Root) =>
  createRoute({
    getParentRoute: () => rootRoute,
    path: "/search",
    validateSearch: Schema.toStandardSchemaV1(SearchParams),
    component: SearchPage,
  })
