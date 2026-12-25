package net.minecraft.entity.mob;

import net.minecraft.entity.EntityType;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.attribute.DefaultAttributeContainer;
import net.minecraft.world.World;

/** Compile-check stub only: mirrors Yarn 1.20.2 MobEntity members we call. */
public abstract class MobEntity extends LivingEntity {
    protected MobEntity(EntityType<? extends MobEntity> entityType, World world) {
        super(entityType, world);
    }

    public static DefaultAttributeContainer.Builder createMobAttributes() {
        return new DefaultAttributeContainer.Builder();
    }

    public void setTarget(LivingEntity target) {
    }
}
