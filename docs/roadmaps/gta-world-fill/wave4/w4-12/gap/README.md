# W4-12 seat-back gap: plan

Epic 1 (one wave): foundation (the `VehicleSpec.seatBack` field in `types.ts`, the helper `seatBackMeasure.ts`), then in parallel the clamp in `anim/rideAuto.ts`, the values in `config.ts`, the test `anim/seatBack.test.ts` and the table `seat-back.md`. Done by the lead directly: the pieces share one contract (a positive radian limit read by `rideAuto` from `VEHICLES[kind].seatBack`) and total about 120 lines. Results: `../seat-back.md`.
