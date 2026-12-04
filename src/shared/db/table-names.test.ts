import { toPublicTableNames } from "./table-names";

it("maps internal table names to public ones and drops PowerSync's own, but the upload queue", () => {
  expect(
    toPublicTableNames(["ps_data__sales", "ps_data_local__upload_queue", "customers", "ps_crud", "ps_oplog", "ps_data__sales"]),
  ).toEqual(["sales", "upload_queue", "customers", "ps_crud"]);
});
