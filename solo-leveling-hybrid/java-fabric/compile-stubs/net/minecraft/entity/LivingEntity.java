package net.minecraft.entity;

import net.minecraft.entity.attribute.EntityAttribute;
import net.minecraft.entity.attribute.EntityAttributeInstance;
import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.world.World;

/** Compile-check stub only: mirrors Yarn 1.20.2 LivingEntity members we call. */
public abstract class LivingEntity extends Entity {
    protected LivingEntity(EntityType<? extends LivingEntity> entityType, World world) {
    }

    public float getMaxHealth() {
        return 20.0F;
    }

    public float getHealth() {
        return 20.0F;
    }

    public EntityAttributeInstance getAttributeInstance(EntityAttribute attribute) {
        return null;
    }

    public boolean addStatusEffect(StatusEffectInstance effect) {
        return true;
    }

    public void setAttacker(LivingEntity attacker) {
    }
}
