package com.sololeveling.hybrid.mixin;

import com.sololeveling.hybrid.entity.ShadowSoldierEntity;
import com.sololeveling.hybrid.shadow.ShadowArmyService;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.mob.MobEntity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Hook on {@code MobEntity#setTarget}: when a shadow minion picks a target,
 * transfer aggro onto the shadow via the Rust aggro formula.
 */
@Mixin(MobEntity.class)
public abstract class MobEntityMixin {
    @Inject(method = "setTarget", at = @At("TAIL"))
    private void sololeveling$onTargetChanged(LivingEntity target, CallbackInfo ci) {
        if (target == null) {
            return;
        }
        MobEntity self = (MobEntity) (Object) this;
        if (self instanceof ShadowSoldierEntity shadow) {
            ShadowArmyService.onShadowTargetChanged(shadow, target);
        }
    }
}
