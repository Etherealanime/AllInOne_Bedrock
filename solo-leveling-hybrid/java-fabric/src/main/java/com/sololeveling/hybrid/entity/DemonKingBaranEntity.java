package com.sololeveling.hybrid.entity;

import com.sololeveling.hybrid.boss.SoloBoss;
import net.minecraft.entity.EntityType;
import net.minecraft.entity.attribute.EntityAttributeInstance;
import net.minecraft.entity.attribute.EntityAttributes;
import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.entity.effect.StatusEffects;
import net.minecraft.entity.mob.HostileEntity;
import net.minecraft.world.World;

/**
 * Demon King Baran ({@code sl:baran}) — reference boss for the Java phase hook.
 *
 * <p>Bedrock currently ships only {@code sl:phase_1}/{@code sl:phase_2} entity
 * component groups without an automatic HP&lt;30% transition; the Java scaffold
 * demonstrates the intended hook via {@code SoloBoss} + {@code BossHooks}.
 */
public class DemonKingBaranEntity extends HostileEntity implements SoloBoss {
    private static final float PHASE_TWO_HEALTH_FRACTION = 0.30F;

    private boolean phaseTwo;

    public DemonKingBaranEntity(EntityType<? extends DemonKingBaranEntity> entityType, World world) {
        super(entityType, world);
    }

    @Override
    public boolean isPhaseTwo() {
        return phaseTwo;
    }

    @Override
    public boolean shouldEnterPhaseTwo() {
        if (phaseTwo || getMaxHealth() <= 0.0F || getHealth() <= 0.0F) {
            return false;
        }
        return getHealth() / getMaxHealth() < PHASE_TWO_HEALTH_FRACTION;
    }

    @Override
    public void enterPhaseTwo() {
        if (phaseTwo) {
            return;
        }
        phaseTwo = true;
        EntityAttributeInstance speed = getAttributeInstance(EntityAttributes.GENERIC_MOVEMENT_SPEED);
        if (speed != null) {
            speed.setBaseValue(speed.getBaseValue() * 1.25);
        }
        addStatusEffect(new StatusEffectInstance(StatusEffects.STRENGTH, 20 * 20, 0));
    }
}
