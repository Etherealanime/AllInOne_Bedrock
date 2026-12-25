package net.minecraft.entity.mob;

import net.minecraft.entity.EntityType;
import net.minecraft.entity.attribute.DefaultAttributeContainer;
import net.minecraft.world.World;

/** Compile-check stub only: mirrors Yarn 1.20.2 HostileEntity members we call. */
public abstract class HostileEntity extends MobEntity {
    protected HostileEntity(EntityType<? extends HostileEntity> entityType, World world) {
        super(entityType, world);
    }

    public static DefaultAttributeContainer.Builder createHostileAttributes() {
        return new DefaultAttributeContainer.Builder();
    }
}
