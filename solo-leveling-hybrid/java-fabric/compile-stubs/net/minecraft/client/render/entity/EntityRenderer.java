package net.minecraft.client.render.entity;

import net.minecraft.entity.Entity;
import net.minecraft.util.Identifier;

/** Compile-check stub only: mirrors Yarn 1.20.2 EntityRenderer#getTexture. */
public abstract class EntityRenderer<T extends Entity> {
    public abstract Identifier getTexture(T entity);
}
