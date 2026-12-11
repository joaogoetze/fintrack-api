import { Router } from "express";
import { PaymentMethodController } from "../controllers/paymentMethod.controller";
import { PaymentMethodRepository } from "../repository/paymentMethod.repository";
import { WalletRepository } from "../repository/wallet.repository";
import { PaymentMethodService } from "../services/paymentMethod.service";

export const paymentMethodRoutes = Router();

const paymentMethodRepository = new PaymentMethodRepository();
const walletRepository = new WalletRepository();
const paymentMethodService = new PaymentMethodService(paymentMethodRepository, walletRepository);
const paymentMethodController = new PaymentMethodController(paymentMethodService);

paymentMethodRoutes.get("/", paymentMethodController.getPaymentMethods);
paymentMethodRoutes.post("/", paymentMethodController.createPaymentMethod);
paymentMethodRoutes.put("/:id", paymentMethodController.updatePaymentMethod);
paymentMethodRoutes.delete("/:id", paymentMethodController.deletePaymentMethod);
paymentMethodRoutes.post("/:id/restore", paymentMethodController.restorePaymentMethod);
