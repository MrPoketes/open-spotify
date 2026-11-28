import { screen, within } from "@testing-library/react"

// The rows of the track list named tableName, without the column header,
// which is the first row.
export const trackRows = (tableName: string) =>
  within(screen.getByRole("table", { name: tableName }))
    .getAllByRole("row")
    .slice(1)
