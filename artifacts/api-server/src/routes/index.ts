import { Router, type IRouter } from "express";
import healthRouter from "./health";
import contractsRouter from "./contracts";
import dashboardRouter from "./dashboard";
import usersRouter from "./users";
import jobsRouter from "./jobs";
import storageRouter from "./storage";

const router: IRouter = Router();

router.use(healthRouter);
router.use(contractsRouter);
router.use(dashboardRouter);
router.use(usersRouter);
router.use(jobsRouter);
router.use(storageRouter);

export default router;
