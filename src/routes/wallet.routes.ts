import { Router } from "express";
import { DeleteImpactRepository } from "../repository/deleteImpact.repository";
import { PaymentMethodRepository } from "../repository/paymentMethod.repository";
import { WalletRepository } from "../repository/wallet.repository";
import { PaymentMethodService } from "../services/paymentMethod.service";
import { WalletService } from "../services/wallet.service";
import { WalletController } from "../controllers/wallet.controller";

export const walletRoutes = Router();

const walletRepository = new WalletRepository();
const paymentMethodService = new PaymentMethodService(new PaymentMethodRepository(), walletRepository);
const walletService = new WalletService(walletRepository, new DeleteImpactRepository(), paymentMethodService);
const walletController = new WalletController(walletService);

walletRoutes.get("/", walletController.getWallets);
walletRoutes.post("/", walletController.createWallet);
walletRoutes.get("/:id/impact", walletController.getDeleteImpact);
walletRoutes.put("/:id", walletController.updateWallet);
walletRoutes.delete("/:id", walletController.deleteWallet);
walletRoutes.post("/:id/restore", walletController.restoreWallet);
