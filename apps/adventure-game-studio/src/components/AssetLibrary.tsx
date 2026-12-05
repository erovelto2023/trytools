import React from 'react';
import { useProject } from '../store';
import { Badge, Button, Section } from './common';
import {
  assetByteSize,
  assetRef,
  assetUsageCount,
  clearAssetReferences,
  resolveAsset,
} from '../lib/assetRegistry';
import { formatBytes } from '../lib/assets';

export function AssetLibrary() {
  const { project, update, compactAssets, toast } = useProject();
  const assets = project.assets ?? [];
  const audio = project.audio ?? [];

  return (
    <Section
      title="Image assets"
      hint="Images are deduplicated by content. Reuse an asset instead of uploading the same picture again."
      actions={<Badge>{assets.length}</Badge>}
    >
      {assets.length === 0 && (
        <p className="muted small">
          Upload images anywhere in the project, then use “Compact images” to build the shared library.
        </p>
      )}
      <div className="asset-list">
        {assets.map((asset) => {
          const usage = assetUsageCount(project, asset.id);
          return (
            <div className="asset-row" key={asset.id}>
              <img
                className="asset-thumb"
                src={resolveAsset(project, assetRef(asset.id)) ?? ''}
                alt={asset.name}
              />
              <div className="asset-copy">
                <input
                  className="input asset-name"
                  value={asset.name}
                  aria-label="Asset name"
                  onChange={(event) =>
                    update(
                      (p) => {
                        const target = p.assets?.find((item) => item.id === asset.id);
                        if (target) target.name = event.target.value;
                      },
                      { coalesce: `asset-name-${asset.id}` },
                    )
                  }
                />
                <span className="muted small">
                  {formatBytes(assetByteSize(asset))} · used {usage} time{usage === 1 ? '' : 's'}
                  {usage === 0 ? ' · unused' : ''}
                </span>
              </div>
              <button
                className="tiny-btn danger"
                title="Delete this asset and clear its references"
                onClick={() => {
                  if (!window.confirm(`Delete “${asset.name}”? ${usage ? `${usage} reference${usage === 1 ? '' : 's'} will be cleared.` : ''}`)) return;
                  update((p) => {
                    clearAssetReferences(p, asset.id);
                    p.assets = (p.assets ?? []).filter((item) => item.id !== asset.id);
                  });
                  toast('Asset deleted', 'info');
                }}
              >
                ✕
              </button>
            </div>
          );
        })}
      </div>
      <div className="button-row">
        <Button size="sm" onClick={compactAssets} disabled={assets.length === 0}>
          Compact images
        </Button>
        <span className="muted small">
          {audio.length} audio clip{audio.length === 1 ? '' : 's'} in the separate audio library below.
        </span>
      </div>
    </Section>
  );
}
