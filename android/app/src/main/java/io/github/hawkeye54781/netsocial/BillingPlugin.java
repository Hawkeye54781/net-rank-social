package io.github.hawkeye54781.netsocial;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryProductDetailsResult;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.Collections;
import java.util.List;

// ponytail: one one-time product, client-side only (no backend to verify receipts against).
// Fine while it unlocks a local feature and the app has no server. Upgrade path = server receipt check.
@CapacitorPlugin(name = "Billing")
public class BillingPlugin extends Plugin {

    private BillingClient client;
    private PluginCall pendingCall;
    private String pendingProductId;

    private void onMain(Runnable r) {
        getActivity().runOnUiThread(r);
    }

    private BillingClient client() {
        if (client == null) {
            client = BillingClient.newBuilder(getContext())
                    .setListener(this::onPurchasesUpdated)
                    .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                    .enableAutoServiceReconnection()
                    .build();
        }
        return client;
    }

    private interface Ready {
        void run(BillingClient c);
    }

    private void connected(PluginCall call, Ready ready) {
        BillingClient c = client();
        if (c.isReady()) {
            ready.run(c);
            return;
        }
        c.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(BillingResult result) {
                onMain(() -> {
                    if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                        ready.run(c);
                    } else {
                        call.reject("Billing unavailable (" + result.getResponseCode() + ")");
                    }
                });
            }

            @Override
            public void onBillingServiceDisconnected() {
            }
        });
    }

    private void acknowledge(BillingClient c, Purchase purchase) {
        if (purchase.isAcknowledged()) return;
        c.acknowledgePurchase(
                AcknowledgePurchaseParams.newBuilder().setPurchaseToken(purchase.getPurchaseToken()).build(),
                result -> { }
        );
    }

    private void onPurchasesUpdated(BillingResult result, List<Purchase> purchases) {
        onMain(() -> {
            if (purchases != null) {
                for (Purchase p : purchases) {
                    if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                        acknowledge(client(), p);
                    }
                }
            }
            PluginCall call = pendingCall;
            if (call == null) return;
            pendingCall = null;

            JSObject ret = new JSObject();
            int code = result.getResponseCode();
            if (code == BillingClient.BillingResponseCode.OK && purchases != null) {
                for (Purchase p : purchases) {
                    if (p.getProducts().contains(pendingProductId) && p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                        ret.put("owned", true);
                        call.resolve(ret);
                        return;
                    }
                }
                ret.put("owned", false);
                ret.put("pending", true);
                call.resolve(ret);
            } else {
                ret.put("owned", false);
                ret.put("cancelled", code == BillingClient.BillingResponseCode.USER_CANCELED);
                call.resolve(ret);
            }
        });
    }

    private void queryProduct(BillingClient c, String productId, ProductReady ready, Runnable fail) {
        QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                .setProductList(Collections.singletonList(
                        QueryProductDetailsParams.Product.newBuilder()
                                .setProductId(productId)
                                .setProductType(BillingClient.ProductType.INAPP)
                                .build()))
                .build();
        c.queryProductDetailsAsync(params, (result, detailsResult) -> onMain(() -> {
            if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                fail.run();
                return;
            }
            QueryProductDetailsResult qr = detailsResult;
            List<ProductDetails> list = qr.getProductDetailsList();
            if (list.isEmpty()) {
                fail.run();
                return;
            }
            ready.run(list.get(0));
        }));
    }

    private interface ProductReady {
        void run(ProductDetails details);
    }

    private static ProductDetails.OneTimePurchaseOfferDetails offerOf(ProductDetails details) {
        List<ProductDetails.OneTimePurchaseOfferDetails> offers = details.getOneTimePurchaseOfferDetailsList();
        if (offers != null && !offers.isEmpty()) return offers.get(0);
        return details.getOneTimePurchaseOfferDetails();
    }

    @PluginMethod
    public void query(PluginCall call) {
        String productId = call.getString("productId");
        if (productId == null) {
            call.reject("Missing productId");
            return;
        }
        onMain(() -> connected(call, c -> {
            QueryPurchasesParams params = QueryPurchasesParams.newBuilder()
                    .setProductType(BillingClient.ProductType.INAPP)
                    .build();
            c.queryPurchasesAsync(params, (result, purchases) -> onMain(() -> {
                if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    call.reject("Billing query failed");
                    return;
                }
                boolean owned = false;
                for (Purchase p : purchases) {
                    if (p.getProducts().contains(productId) && p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                        owned = true;
                        acknowledge(c, p);
                    }
                }
                JSObject ret = new JSObject();
                ret.put("owned", owned);
                queryProduct(c, productId, details -> {
                    ProductDetails.OneTimePurchaseOfferDetails offer = offerOf(details);
                    if (offer != null && offer.getFormattedPrice() != null) {
                        ret.put("price", offer.getFormattedPrice());
                    }
                    call.resolve(ret);
                }, () -> call.resolve(ret));
            }));
        }));
    }

    @PluginMethod
    public void purchase(PluginCall call) {
        String productId = call.getString("productId");
        if (productId == null) {
            call.reject("Missing productId");
            return;
        }
        if (pendingCall != null) {
            call.reject("Purchase already in progress");
            return;
        }
        onMain(() -> connected(call, c -> queryProduct(c, productId, details -> {
            ProductDetails.OneTimePurchaseOfferDetails offer = offerOf(details);
            if (offer == null || offer.getOfferToken() == null) {
                call.reject("Product not available");
                return;
            }
            BillingFlowParams params = BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(Collections.singletonList(
                            BillingFlowParams.ProductDetailsParams.newBuilder()
                                    .setProductDetails(details)
                                    .setOfferToken(offer.getOfferToken())
                                    .build()))
                    .build();
            pendingCall = call;
            pendingProductId = productId;
            BillingResult launch = c.launchBillingFlow(getActivity(), params);
            if (launch.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                pendingCall = null;
                call.reject("Could not start purchase (" + launch.getResponseCode() + ")");
            }
        }, () -> call.reject("Product not available"))));
    }
}
