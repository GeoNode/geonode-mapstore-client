
/*
 * Copyright 2021, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import get from 'lodash/get';
import set from 'lodash/set';
import {
    resourceToLayerConfig,
    getResourcePermissions,
    permissionsCompactToLists,
    availableResourceTypes,
    setAvailableResourceTypes,
    getGeoNodeMapLayers,
    toGeoNodeMapConfig,
    toMapStoreMapConfig,
    parseStyleName,
    canCopyResource,
    processUploadResponse,
    parseUploadResponse,
    cleanUrl,
    getResourceTypesInfo,
    parseCatalogResource,
    ResourceTypes,
    FEATURE_INFO_FORMAT,
    isDocumentExternalSource,
    hasDefaultDownload,
    getDownloadUrlInfo,
    getCataloguePath,
    getResourceWithLinkedResources,
    getResourceAdditionalProperties,
    getDimensions,
    canManageResourcePublishing,
    canManageResourceOptions,
    canManageResourceSettings,
    canAccessPermissions,
    formatResourceLinkUrl,
    canEditMap,
    getResourceStatuses
} from '../ResourceUtils';

import {setSupportedLocales} from '@mapstore/framework/utils/LocaleUtils';

describe('Test Resource Utils', () => {
    it('should keep the wms params from the url if available', () => {
        const newLayer = resourceToLayerConfig({
            alternate: 'geonode:layer_name',
            links: [{
                extension: 'html',
                link_type: 'OGC:WMS',
                name: 'OGC WMS Service',
                mime: 'text/html',
                url: 'http://localhost:8080/geoserver/wms?map=name&map_resolution=91'
            }],
            title: 'Layer title',
            perms: [],
            pk: 1
        });
        expect(newLayer.params).toEqual({ map: 'name', map_resolution: '91' });
    });
    it('test resourceToLayerConfig with layer settings of the dataset', () => {
        const newLayer = resourceToLayerConfig({
            alternate: 'geonode:layer_name',
            links: [{
                extension: 'html',
                link_type: 'OGC:WMS',
                name: 'OGC WMS Service',
                mime: 'text/html',
                url: 'http://localhost:8080/geoserver/wms?map=name&map_resolution=91'
            }],
            title: 'Layer title',
            perms: [],
            pk: 1,
            data: {opacity: 0.8}
        });
        expect(newLayer.opacity).toBe(0.8);
    });
    it('test resourceToLayerConfig does not override generated id and bbox with the persisted layer settings', () => {
        const geonodeBbox = { crs: 'EPSG:4326', bounds: { minx: 0, miny: 0, maxx: 1, maxy: 1 } };
        const resource = {
            alternate: 'geonode:layer_name',
            links: [{ link_type: 'OGC:WMS', url: '/geoserver/wms' }],
            title: 'Layer title',
            perms: [],
            pk: 1,
            extent: { coords: [10, 20, 30, 40] }
        };
        [
            { layerSettings: { id: 'geonode-id', bbox: geonodeBbox, opacity: 0.5 } },
            { id: 'geonode-id', bbox: geonodeBbox, opacity: 0.5 } // legacy format
        ].forEach((data) => {
            const firstLayer = resourceToLayerConfig({ ...resource, data });
            const secondLayer = resourceToLayerConfig({ ...resource, data });
            expect(firstLayer.id).toBeTruthy();
            expect(firstLayer.id).toNotBe('geonode-id');
            expect(firstLayer.id).toNotBe(secondLayer.id);
        });
    });

    it('should parse arcgis dataset', () => {
        const newLayer = resourceToLayerConfig({
            alternate: 'remoteWorkspace:1',
            title: 'Layer title',
            perms: [],
            links: [{
                extension: 'html',
                link_type: 'image',
                mime: 'text/html',
                name: 'ArcGIS REST ImageServer',
                url: 'http://localhost:8080/MapServer'
            }],
            pk: 1,
            ptype: 'gxp_arcrestsource'
        });
        expect(newLayer.type).toBe('arcgis');
        expect(newLayer.name).toBe('1');
        expect(newLayer.url).toBe('http://localhost:8080/MapServer');
    });

    it('getResourceStatuses does not throw for a null resource', () => {
        const status = getResourceStatuses(null);
        expect(status.isProcessing).toBe(false);
        expect(status.isDeleting).toBe(false);
        expect(status.isCopying).toBe(false);
        expect(status.items).toEqual([]);
    });
    it('should getViewedResourcePermissions', () => {
        const data = [{
            name: "testType",
            allowed_perms: {
                compact: {
                    test1: [
                        {
                            name: 'none',
                            label: 'None'
                        },
                        {
                            name: 'view',
                            label: 'View'
                        }
                    ]
                }
            }
        }];
        const groups = [];
        const permissionOptions = getResourcePermissions(data[0].allowed_perms.compact, groups);
        expect(permissionOptions).toEqual({
            test1: [
                { value: 'none', labelId: `gnviewer.nonePermission`, label: 'None' },
                { value: 'view', labelId: `gnviewer.viewPermission`, label: 'View' }
            ]
        });
    });

    it('should disable current user entry when permission is manage', () => {
        const compactPermissions = {
            groups: [],
            users: [
                { id: 10, username: 'current.user', permissions: 'manage' }
            ],
            organizations: []
        };
        const user = { pk: 10 };

        const result = permissionsCompactToLists(compactPermissions, user);

        expect(result.entries).toEqual([
            {
                id: 10,
                username: 'current.user',
                permissions: 'manage',
                type: 'user',
                disabled: true,
                name: 'current.user',
                avatar: undefined
            }
        ]);
    });

    it('should not disable non-current-user or non-manage entries', () => {
        const compactPermissions = {
            groups: [],
            users: [
                { id: 10, username: 'current.user', permissions: 'view' },
                { id: 11, username: 'other.user', permissions: 'manage' }
            ],
            organizations: [
                { id: 100, title: 'Org 1', permissions: 'manage' }
            ]
        };
        const user = { pk: 10 };

        const result = permissionsCompactToLists(compactPermissions, user);

        expect(result.entries.map(({ id, type, disabled }) => ({ id, type, disabled }))).toEqual([
            { id: 10, type: 'user', disabled: true },
            { id: 11, type: 'user', disabled: false },
            { id: 100, type: 'group', disabled: false }
        ]);
    });

    it('should setAvailableResourceTypes', () => {
        setAvailableResourceTypes({ test: 'test data' });

        expect(availableResourceTypes).toEqual({ test: 'test data' });
    });
    it('should convert data blob to geonode maplayers', () => {
        const data = {
            map: {
                layers: [
                    { id: '01', type: 'osm', source: 'osm' },
                    { id: '02', type: 'vector', features: [] },
                    {
                        id: '03',
                        type: 'wms',
                        name: 'geonode:layer',
                        url: 'geoserver/wms',
                        style: 'geonode:style',
                        availableStyles: [{ name: 'custom:style', title: 'My Style', format: 'css', metadata: {} }],
                        extendedParams: { pk: 1, mapLayer: { pk: 10 } },
                        opacity: 0.5,
                        visibility: false
                    }
                ]
            }
        };
        const mapLayers = getGeoNodeMapLayers(data);
        expect(mapLayers.length).toBe(1);
        expect(mapLayers[0]).toEqual({
            pk: 10,
            extra_params: {
                msId: '03'
            },
            current_style: 'geonode:style',
            name: 'geonode:layer',
            opacity: 0.5,
            visibility: false,
            order: 0
        });
    });
    it('should convert data blob to geonode map properties', () => {
        const data = {
            map: {
                projection: 'EPSG:3857',
                layers: [
                    { id: '01', type: 'osm', source: 'osm' },
                    { id: '02', type: 'vector', features: [] },
                    {
                        id: '03',
                        type: 'wms',
                        name: 'geonode:layer',
                        url: 'geoserver/wms',
                        style: 'geonode:style',
                        availableStyles: [{ name: 'custom:style', title: 'My Style' }],
                        extendedParams: { pk: 1, mapLayer: { pk: 10 } }
                    }
                ]
            }
        };
        const mapState = {
            bbox: {
                bounds: { minx: -10, miny: -10, maxx: 10, maxy: 10 },
                crs: 'EPSG:4326'
            }
        };
        const geoNodeMapConfig = toGeoNodeMapConfig(data, mapState);
        expect(geoNodeMapConfig.maplayers.length).toBe(1);
    });
    it('should transform a resource to a mapstore map config', () => {
        const resource = {
            maplayers: [
                {
                    pk: 10,
                    current_style: 'geonode:style01',
                    extra_params: {
                        msId: '03'
                    },
                    dataset: {
                        pk: 1,
                        alternate: 'geonode:layer'
                    }
                }
            ],
            data: {
                map: {
                    layers: [
                        { id: '01', type: 'osm', source: 'osm', group: 'background', visibility: true },
                        { id: '02', type: 'vector', features: [] },
                        {
                            id: '03',
                            type: 'wms',
                            name: 'geonode:layer',
                            url: 'geoserver/wms',
                            style: 'geonode:style',
                            extendedParams: {
                                mapLayer: {
                                    pk: 10
                                }
                            }
                        }
                    ]
                }
            }
        };
        const baseConfig = {
            map: {
                layers: [
                    { type: 'osm', source: 'osm', group: 'background', visibility: true }
                ]
            }
        };
        const mapStoreMapConfig = toMapStoreMapConfig(resource, baseConfig);
        expect(mapStoreMapConfig).toEqual(
            {
                map: {
                    sources: {},
                    layers: [
                        { id: '01', type: 'osm', source: 'osm', group: 'background', visibility: true },
                        { id: '02', type: 'vector', features: [] },
                        {
                            id: '03',
                            type: 'wms',
                            name: 'geonode:layer',
                            url: 'geoserver/wms',
                            style: 'geonode:style01',
                            extendedParams: { pk: 1, alternate: 'geonode:layer', mapLayer: { pk: 10 } }
                        }
                    ]
                }
            }
        );
    });
    it('should transform a resource to a mapstore map config, with featureInfo', () => {
        const resource = {
            maplayers: [
                {
                    pk: 10,
                    current_style: 'geonode:style01',
                    extra_params: {
                        msId: '03'
                    },
                    dataset: {
                        pk: 1,
                        alternate: 'geonode:layer'
                    }
                }
            ],
            data: {
                map: {
                    layers: [
                        { id: '01', type: 'osm', source: 'osm', group: 'background', visibility: true },
                        { id: '02', type: 'vector', features: [] },
                        {
                            id: '03',
                            type: 'wms',
                            name: 'geonode:layer',
                            url: 'geoserver/wms',
                            style: 'geonode:style',
                            extendedParams: {
                                mapLayer: {
                                    pk: 10
                                }
                            },
                            featureInfo: {
                                template: "<div>test</div>",
                                format: FEATURE_INFO_FORMAT
                            }
                        }
                    ]
                }
            }
        };
        const baseConfig = {
            map: {
                layers: [
                    { type: 'osm', source: 'osm', group: 'background', visibility: true }
                ]
            }
        };
        const mapStoreMapConfig = toMapStoreMapConfig(resource, baseConfig);
        expect(mapStoreMapConfig).toEqual(
            {
                map: {
                    sources: {},
                    layers: [
                        { id: '01', type: 'osm', source: 'osm', group: 'background', visibility: true },
                        { id: '02', type: 'vector', features: [] },
                        {
                            id: '03',
                            type: 'wms',
                            name: 'geonode:layer',
                            url: 'geoserver/wms',
                            style: 'geonode:style01',
                            extendedParams: { pk: 1, alternate: 'geonode:layer', mapLayer: { pk: 10 } },
                            featureInfo: { template: "<div>test</div>", format: FEATURE_INFO_FORMAT }
                        }
                    ]
                }
            }
        );
    });
    it('should transform a resource to a mapstore map config and to not update backgrounds', () => {
        const resource = {
            maplayers: [
                {
                    pk: 10,
                    current_style: 'geonode:style01',
                    extra_params: {
                        msId: '03'
                    },
                    dataset: {
                        pk: 1,
                        alternate: 'geonode:layer'
                    }
                }
            ],
            data: {
                map: {
                    layers: [
                        { id: '01', type: 'osm', source: 'osm', group: 'background', visibility: true },
                        { id: '02', type: 'vector', features: [] },
                        {
                            id: '03',
                            type: 'wms',
                            name: 'geonode:layer',
                            url: 'geoserver/wms',
                            style: 'geonode:style',
                            extendedParams: {
                                mapLayer: {
                                    pk: 10
                                }
                            }
                        }
                    ]
                }
            }
        };
        const baseConfig = {
            map: {
                layers: [
                    {
                        name: 'OpenTopoMap',
                        provider: 'OpenTopoMap',
                        source: 'OpenTopoMap',
                        type: 'tileprovider',
                        visibility: true,
                        group: 'background'
                    }
                ]
            }
        };
        const mapStoreMapConfig = toMapStoreMapConfig(resource, baseConfig);
        expect(mapStoreMapConfig).toEqual(
            {
                map: {
                    sources: {},
                    layers: [
                        {
                            id: '01',
                            type: 'osm',
                            source: 'osm',
                            group: 'background',
                            visibility: true
                        },
                        { id: '02', type: 'vector', features: [] },
                        {
                            id: '03',
                            type: 'wms',
                            name: 'geonode:layer',
                            url: 'geoserver/wms',
                            style: 'geonode:style01',
                            extendedParams: { pk: 1, alternate: 'geonode:layer', mapLayer: { pk: 10 } }
                        }
                    ]
                }
            }
        );
    });

    it('transform a resource to a mapstore map config with featureinfo template', () => {
        const template = '<div>LAYER<div/>';
        const resource = {
            maplayers: [
                {
                    pk: 10,
                    current_style: 'geonode:style01',
                    extra_params: {
                        msId: '03'
                    },
                    dataset: {
                        pk: 1,
                        featureinfo_custom_template: '<div>Test</div>'
                    }
                }
            ],
            data: {
                map: {
                    layers: [
                        {
                            id: '03',
                            type: 'wms',
                            name: 'geonode:layer',
                            url: 'geoserver/wms',
                            style: 'geonode:style',
                            extendedParams: {
                                mapLayer: {
                                    pk: 10
                                }
                            },
                            featureInfo: {
                                template,
                                format: FEATURE_INFO_FORMAT
                            }
                        }
                    ]
                }
            }
        };
        const baseConfig = {
            map: {
                layers: [
                    { type: 'osm', source: 'osm', group: 'background', visibility: true }
                ]
            }
        };
        const mapStoreMapConfig = toMapStoreMapConfig(resource, baseConfig);
        expect(mapStoreMapConfig).toBeTruthy();
        const layers = mapStoreMapConfig.map.layers;
        expect(layers.length).toBe(1);
        expect(layers[0].featureInfo).toEqual({ template, format: FEATURE_INFO_FORMAT });
    });

    it('getGeoNodeMapLayers omits pk for fresh-added layers (no maplayer.pk yet)', () => {
        const data = {
            map: {
                layers: [{
                    id: '03',
                    type: 'wms',
                    name: 'geonode:layer',
                    extendedParams: { pk: 1 }
                }]
            }
        };
        const mapLayers = getGeoNodeMapLayers(data);
        expect(mapLayers.length).toBe(1);
        expect(mapLayers[0].pk).toBe(undefined);
        expect(mapLayers[0].name).toBe('geonode:layer');
    });

    it('getGeoNodeMapLayers filters out layers without extendedParams.pk', () => {
        const data = {
            map: {
                layers: [
                    { id: '01', type: 'osm', source: 'osm' },
                    { id: '02', type: 'vector', features: [] },
                    { id: '03', type: 'wms', name: 'remote:wms', extendedParams: {} }
                ]
            }
        };
        expect(getGeoNodeMapLayers(data)).toEqual([]);
    });

    it('toGeoNodeMapConfig cleans up extendedParams to { pk, alternate, mapLayer: { pk } } and drops other keys', () => {
        const data = {
            map: {
                layers: [{
                    id: '03',
                    type: 'wms',
                    name: 'geonode:layer',
                    extendedParams: {
                        pk: 1,
                        alternate: 'geonode:layer',
                        mapLayer: { pk: 10 },
                        defaultStyle: { name: 'foo', title: 'bar' },
                        unrelated: 'should be dropped'
                    }
                }]
            }
        };
        const result = toGeoNodeMapConfig(data);
        expect(result.data.map.layers[0].extendedParams).toEqual({
            pk: 1,
            alternate: 'geonode:layer',
            mapLayer: { pk: 10 }
        });
    });

    it('toGeoNodeMapConfig cleanup omits mapLayer for fresh-add layers', () => {
        const data = {
            map: {
                layers: [{
                    id: '03',
                    type: 'wms',
                    name: 'geonode:layer',
                    extendedParams: { pk: 1, alternate: 'geonode:layer' }
                }]
            }
        };
        const result = toGeoNodeMapConfig(data);
        expect(result.data.map.layers[0].extendedParams).toEqual({ pk: 1, alternate: 'geonode:layer' });
    });

    it('toMapStoreMapConfig removes geonode layers without a matching maplayer (orphans)', () => {
        const resource = {
            maplayers: [],
            data: {
                map: {
                    layers: [
                        { id: '01', type: 'osm', source: 'osm', group: 'background', visibility: true },
                        {
                            id: '03',
                            type: 'wms',
                            name: 'geonode:layer',
                            extendedParams: { pk: 1, mapLayer: { pk: 10 } }
                        }
                    ]
                }
            }
        };
        const result = toMapStoreMapConfig(resource, { map: { layers: [] } });
        expect(result.map.layers).toEqual([
            { id: '01', type: 'osm', source: 'osm', group: 'background', visibility: true }
        ]);
    });

    it('toMapStoreMapConfig falls back to layer.extendedParams.pk when mapLayer.dataset is missing', () => {
        const resource = {
            maplayers: [{
                pk: 10,
                extra_params: { msId: '03' }
            }],
            data: {
                map: {
                    layers: [{
                        id: '03',
                        type: 'wms',
                        name: 'geonode:layer',
                        extendedParams: { pk: 1, alternate: 'geonode:layer', mapLayer: { pk: 10 } }
                    }]
                }
            }
        };
        const result = toMapStoreMapConfig(resource, { map: { layers: [] } });
        expect(result.map.layers[0].extendedParams).toEqual({
            pk: 1,
            alternate: 'geonode:layer',
            mapLayer: { pk: 10 }
        });
    });

    it('toGeoNodeMapConfig → toMapStoreMapConfig round-trip preserves the extendedParams shape', () => {
        const data = {
            map: {
                layers: [{
                    id: '03',
                    type: 'wms',
                    name: 'geonode:layer',
                    style: 'geonode:style',
                    extendedParams: { pk: 1, alternate: 'geonode:layer', mapLayer: { pk: 10 } }
                }]
            }
        };
        const saved = toGeoNodeMapConfig(data);
        const resource = {
            ...saved,
            maplayers: saved.maplayers.map(ml => ({ ...ml, dataset: { pk: 1, alternate: 'geonode:layer' } }))
        };
        const reloaded = toMapStoreMapConfig(resource, { map: { layers: [] } });
        expect(reloaded.map.layers[0].extendedParams).toEqual({
            pk: 1,
            alternate: 'geonode:layer',
            mapLayer: { pk: 10 }
        });
    });

    it('should parse style name into accepted format', () => {
        const styleObj = {
            name: 'testName',
            workspace: 'test'
        };

        const pasrsedStyleName = parseStyleName(styleObj);

        expect(pasrsedStyleName).toBe('test:testName');
    });

    it('should test canCopyResource with different resource type', () => {
        const user = { perms: ['add_resource'] };
        expect(canCopyResource({ resource_type: 'dataset', perms: ['download_resourcebase'], is_copyable: true }, user)).toBe(true);
        expect(canCopyResource({ resource_type: 'document', perms: ['download_resourcebase'], is_copyable: true }, user)).toBe(true);
        expect(canCopyResource({ resource_type: 'map', perms: [], is_copyable: true }, user)).toBe(true);
        expect(canCopyResource({ resource_type: 'geostory', perms: [], is_copyable: true }, user)).toBe(true);
        expect(canCopyResource({ resource_type: 'dashboard', perms: [], is_copyable: true }, user)).toBe(true);

        expect(canCopyResource({ resource_type: 'dataset', perms: [], is_copyable: true }, user)).toBe(false);
        expect(canCopyResource({ resource_type: 'document', perms: [], is_copyable: true }, user)).toBe(false);
        expect(canCopyResource({ resource_type: 'map', perms: [] }, user)).toBe(false);
        expect(canCopyResource({ resource_type: 'geostory', perms: [] }, user)).toBe(false);
        expect(canCopyResource({ resource_type: 'dashboard', perms: [] }, user)).toBe(false);
    });

    it('should test processUploadResponse', () => {
        const prev = [{
            id: 1,
            name: 'test1',
            create_date: '2022-04-13T11:24:55.444578Z',
            state: 'PENDING',
            progress: 0,
            complete: false
        },
        {
            id: 2,
            name: 'test2',
            create_date: '2022-04-13T11:24:54.042291Z',
            state: 'PENDING',
            progress: 0,
            complete: false
        },
        {
            id: 3,
            name: 'test3',
            create_date: '2022-04-13T11:24:54.042291Z',
            state: 'PENDING',
            progress: 20,
            complete: false
        }];
        const current = [{
            id: 1,
            name: 'test1',
            create_date: '2022-04-13T11:24:55.444578Z',
            state: 'RUNNING',
            progress: 100,
            complete: true
        },
        {
            id: 2,
            name: 'test2',
            create_date: '2022-04-13T11:24:54.042291Z',
            state: 'PENDING',
            progress: 40,
            complete: false,
            resume_url: 'test/upload/delete/439'
        },
        {
            id: 3,
            name: 'test3',
            create_date: '2022-04-13T11:24:54.042291Z',
            state: 'COMPLETE',
            progress: 100,
            complete: true
        },
        {
            id: 4,
            name: 'test4',
            create_date: '2022-04-13T11:24:54.042291Z',
            state: 'COMPLETE',
            progress: 100,
            complete: true
        },
        {
            exec_id: 23,
            name: 'test3',
            created: '2022-05-13T12:24:54.042291Z',
            status: 'running',
            complete: false
        }];

        expect(processUploadResponse([...prev, ...current])).toEqual([
            {
                exec_id: 23,
                name: 'test3',
                created: '2022-05-13T12:24:54.042291Z',
                status: 'running',
                complete: false,
                create_date: '2022-05-13T12:24:54.042291Z',
                id: 23
            },
            {
                id: 1,
                name: 'test1',
                create_date: '2022-04-13T11:24:55.444578Z',
                state: 'RUNNING',
                progress: 100,
                complete: true
            },
            {
                id: 4,
                name: 'test4',
                create_date: '2022-04-13T11:24:54.042291Z',
                state: 'COMPLETE',
                progress: 100,
                complete: true
            },
            {
                id: 3,
                name: 'test3',
                create_date: '2022-04-13T11:24:54.042291Z',
                state: 'COMPLETE',
                progress: 100,
                complete: true
            },
            {
                id: 2,
                name: 'test2',
                create_date: '2022-04-13T11:24:54.042291Z',
                state: 'PENDING',
                progress: 40,
                complete: false,
                resume_url: 'test/upload/delete/439'
            }
        ]);
    });

    it('should test parseUploadResponse', () => {
        const uploads = [
            {
                id: 3,
                name: 'test3',
                create_date: '2022-04-13T11:24:54.042291Z',
                state: 'COMPLETE',
                progress: 100,
                complete: true
            },
            {
                id: 2,
                name: 'test2',
                create_date: '2022-04-13T12:24:54.042291Z',
                state: 'PENDING',
                progress: 40,
                complete: false,
                resume_url: 'test/upload/delete/439'
            }
        ];

        expect(parseUploadResponse(uploads)).toEqual([
            {
                id: 2,
                name: 'test2',
                create_date: '2022-04-13T12:24:54.042291Z',
                state: 'PENDING',
                progress: 40,
                complete: false,
                resume_url: 'test/upload/delete/439'
            },
            {
                id: 3,
                name: 'test3',
                create_date: '2022-04-13T11:24:54.042291Z',
                state: 'COMPLETE',
                progress: 100,
                complete: true
            }
        ]);
    });

    it('should clean url', () => {
        const testUrl = 'https://test.com/dataset/808?filter=time';

        const url = cleanUrl(testUrl);

        expect(url).toEqual('https://test.com/dataset/808');
    });

    describe('Test getResourceTypesInfo', () => {
        it('test dataset of getResourceTypesInfo', () => {
            const {
                icon,
                canPreviewed,
                formatMetadataUrl,
                name
            } = getResourceTypesInfo()[ResourceTypes.DATASET];
            let resource = {
                perms: ['view_resourcebase'],
                store: "workspace",
                alternate: 'name:test',
                pk: "100"
            };
            expect(icon.glyph).toBe('dataset');
            expect(canPreviewed(resource)).toBeTruthy();
            expect(name).toBe('Dataset');

            expect(formatMetadataUrl(resource)).toBe('#/metadata/100');

        });
        it('test map of getResourceTypesInfo', () => {
            const {
                icon,
                canPreviewed,
                formatMetadataUrl,
                name
            } = getResourceTypesInfo()[ResourceTypes.MAP];
            let resource = {
                perms: ['view_resourcebase'],
                pk: "100"
            };
            expect(icon.glyph).toBe('1-map');
            expect(canPreviewed(resource)).toBeTruthy();
            expect(name).toBe('Map');
            expect(formatMetadataUrl(resource)).toBe('#/metadata/100');
        });
        it('test document of getResourceTypesInfo', () => {
            const {
                icon,
                canPreviewed,
                hasPermission,
                canDownload,
                formatMetadataUrl,
                metadataPreviewUrl,
                name
            } = getResourceTypesInfo()[ResourceTypes.DOCUMENT];
            let resource = {
                perms: ['download_resourcebase'],
                pk: "100",
                extension: "pdf"
            };
            expect(icon.glyph).toBe('document');
            expect(canPreviewed(resource)).toBeTruthy();
            expect(hasPermission(resource)).toBeTruthy();
            expect(name).toBe('Document');
            expect(formatMetadataUrl(resource)).toBe('#/metadata/100');
            expect(metadataPreviewUrl(resource)).toBe('/metadata/100/embed');
            expect(canDownload(resource)).toBeTruthy();
            const viewOnlyResource = {
                perms: ['view_resourcebase'],
                pk: "100",
                extension: "pdf"
            };
            expect(canPreviewed(viewOnlyResource)).toBeFalsy();
            expect(hasPermission(viewOnlyResource)).toBeTruthy();
            expect(canDownload(viewOnlyResource)).toBeFalsy();
            expect(hasPermission({ perms: [], pk: "100" })).toBeFalsy();
        });
        it('test geostory of getResourceTypesInfo', () => {
            const {
                icon,
                canPreviewed,
                formatMetadataUrl,
                name
            } = getResourceTypesInfo()[ResourceTypes.GEOSTORY];
            let resource = {
                perms: ['view_resourcebase'],
                pk: "100"
            };
            expect(icon.glyph).toBe('geostory');
            expect(canPreviewed(resource)).toBeTruthy();
            expect(name).toBe('GeoStory');
            expect(formatMetadataUrl(resource)).toBe('#/metadata/100');
        });
        it('test dashboard of getResourceTypesInfo', () => {
            const {
                icon,
                canPreviewed,
                formatMetadataUrl,
                name
            } = getResourceTypesInfo()[ResourceTypes.DASHBOARD];
            let resource = {
                perms: ['view_resourcebase'],
                pk: "100"
            };
            expect(icon.glyph).toBe('dashboard');
            expect(canPreviewed(resource)).toBeTruthy();
            expect(name).toBe('Dashboard');
            expect(formatMetadataUrl(resource)).toBe('#/metadata/100');
        });
    });
    it('test isDocumentExternalSource', () => {
        let resource = { resource_type: "document", sourcetype: "REMOTE" };
        expect(isDocumentExternalSource(resource)).toBeTruthy();

        // LOCAL
        resource = {...resource, sourcetype: "LOCAL"};
        expect(isDocumentExternalSource(resource)).toBeFalsy();

        // NOT DOCUMENT
        resource = {...resource, resource_type: "dataset"};
        expect(isDocumentExternalSource(resource)).toBeFalsy();
    });
    it('test hasDefaultDownload', () => {
        expect(hasDefaultDownload(null)).toBeFalsy();
        expect(hasDefaultDownload(undefined)).toBeFalsy();
        expect(hasDefaultDownload({})).toBeFalsy();
        expect(hasDefaultDownload({ download_urls: null })).toBeFalsy();
        expect(hasDefaultDownload({ download_urls: [] })).toBeFalsy();
        expect(hasDefaultDownload({ download_urls: [{ url: '/a', "default": false }] })).toBeFalsy();
        expect(hasDefaultDownload({ download_urls: [{ url: '/a' }] })).toBeFalsy();
        expect(hasDefaultDownload({ download_urls: [{ url: '/a', "default": true }] })).toBeTruthy();
        expect(hasDefaultDownload({ download_urls: [{ url: '/a' }, { url: '/b', "default": true }] })).toBeTruthy();
    });
    it('test getDownloadUrlInfo', () => {
        const downloadData = { url: "/someurl", ajax_safe: true };

        // EXTERNAL SOURCE (document, remote) → href
        let resource = { download_urls: [downloadData], href: "/somehref", resource_type: "document", sourcetype: "REMOTE"};
        let downloadInfo = getDownloadUrlInfo(resource);
        expect(downloadInfo.url).toBe("/somehref");
        expect(downloadInfo.ajaxSafe).toBeFalsy();

        // Non-dataset, single download_url → use that entry (length === 1 fallback)
        resource = { download_urls: [downloadData] };
        downloadInfo = getDownloadUrlInfo(resource);
        expect(downloadInfo.url).toBe(downloadData.url);
        expect(downloadInfo.ajaxSafe).toBeTruthy();

        // HREF fallback (no download_urls)
        resource = { href: "/someurl" };
        downloadInfo = getDownloadUrlInfo(resource);
        expect(downloadInfo.url).toBe(resource.href);
        expect(downloadInfo.ajaxSafe).toBeFalsy();

        // Non-dataset, single entry, not ajax safe
        resource = { download_urls: [{ ...downloadData, ajax_safe: false }] };
        downloadInfo = getDownloadUrlInfo(resource);
        expect(downloadInfo.url).toBe(downloadData.url);
        expect(downloadInfo.ajaxSafe).toBeFalsy();

        // Dataset with default download → url and ajaxSafe from default entry
        resource = { resource_type: ResourceTypes.DATASET, download_urls: [{ ...downloadData, "default": true }] };
        downloadInfo = getDownloadUrlInfo(resource);
        expect(downloadInfo.url).toBe(downloadData.url);
        expect(downloadInfo.ajaxSafe).toBeTruthy();

        // Dataset with download_urls but no default → url null, ajaxSafe false
        resource = { resource_type: ResourceTypes.DATASET, download_urls: [{ url: '/asset', "default": false }] };
        downloadInfo = getDownloadUrlInfo(resource);
        expect(downloadInfo.url).toBeFalsy();
        expect(downloadInfo.ajaxSafe).toBeFalsy();

        // Dataset with multiple entries, one default → use default
        resource = {
            resource_type: ResourceTypes.DATASET,
            download_urls: [
                { url: '/asset1', "default": false },
                { url: '/dataset', "default": true, ajax_safe: true }
            ]
        };
        downloadInfo = getDownloadUrlInfo(resource);
        expect(downloadInfo.url).toBe('/dataset');
        expect(downloadInfo.ajaxSafe).toBeTruthy();

        // Non-dataset with multiple entries, one default → use default
        resource = {
            download_urls: [
                { url: '/other', "default": false },
                { url: '/default', "default": true, ajax_safe: false }
            ]
        };
        downloadInfo = getDownloadUrlInfo(resource);
        expect(downloadInfo.url).toBe('/default');
        expect(downloadInfo.ajaxSafe).toBeFalsy();
    });
    it('test getCataloguePath', () => {

        // default
        expect(getCataloguePath()).toBe('');

        // valid path and catalogPath not configured
        let path = '/catalogue/#/search/filter';
        expect(getCataloguePath(path)).toBe(path);

        const cPath = 'localConfig.geoNodeSettings.catalogPagePath';
        if (!window.__GEONODE_CONFIG__) window.__GEONODE_CONFIG__ = {};
        const prevValue = get(window.__GEONODE_CONFIG__, cPath);
        set(window.__GEONODE_CONFIG__, cPath, "/catalog/");

        // valid path and catalogPath configured
        expect(getCataloguePath(path)).toBe('/catalog/#/search/filter');

        // not catalogue path and catalogPath configured
        expect(getCataloguePath('/some/#/search/filter')).toBe('/some/#/search/filter');

        // reset value
        set(window.__GEONODE_CONFIG__, cPath, prevValue);
    });
    it("getResourceWithLinkedResources", () => {
        expect(getResourceWithLinkedResources({})).toEqual({});
        expect(getResourceWithLinkedResources()).toEqual({});
        expect(getResourceWithLinkedResources({pk: 1, linked_resources: {linked_to: ["1"], linked_by: ["1"]}}))
            .toEqual({pk: 1, linkedResources: {linkedBy: ["1"], linkedTo: ["1"]}});
        expect(getResourceWithLinkedResources({linked_resources: {linked_to: ["1"], linked_by: ["1"]}}))
            .toEqual({linkedResources: {linkedBy: ["1"], linkedTo: ["1"]}});
    });
    it('getResourceAdditionalProperties', () => {
        expect(getResourceAdditionalProperties({})).toEqual({assets: [ { _showEmptyState: true } ]});
        expect(getResourceAdditionalProperties()).toEqual({assets: [ { _showEmptyState: true } ]});
        expect(getResourceAdditionalProperties({pk: 1, linked_resources: {linked_to: ["1"], linked_by: ["1"]}}))
            .toEqual({pk: 1, linkedResources: {linkedBy: ["1"], linkedTo: ["1"]}, assets: [ { _showEmptyState: true } ]});
        expect(getResourceAdditionalProperties({
            pk: 1,
            links: [
                {
                    extension: '3dtiles',
                    extras: {
                        type: 'asset',
                        content: {
                            title: 'Original',
                            description: null,
                            type: '3dtiles',
                            download_url: '/api/v2/assets/12/download'
                        }
                    },
                    link_type: 'uploaded',
                    mime: '',
                    name: 'tileset',
                    url: '/path'
                },
                {
                    extension: '3dtiles',
                    extras: {
                        type: 'asset',
                        content: {
                            title: null,
                            description: null,
                            type: '3dtiles',
                            download_url: '/api/v2/assets/12/download'
                        }
                    },
                    link_type: 'uploaded',
                    mime: '',
                    name: 'tileset',
                    url: '/path'
                },
                {
                    extension: 'xml',
                    link_type: 'metadata',
                    mime: 'text/xml',
                    name: 'ISO',
                    url: '/path'
                }
            ]
        }))
            .toEqual({
                pk: 1,
                assets: [
                    {
                        extension: '3dtiles',
                        extras: {
                            type: 'asset',
                            content: {
                                title: 'Original',
                                description: null,
                                type: '3dtiles',
                                download_url: '/api/v2/assets/12/download'
                            }
                        },
                        link_type: 'uploaded',
                        mime: '',
                        name: 'tileset',
                        url: '/path'
                    }
                ],
                links: [
                    {
                        extension: '3dtiles',
                        extras: {
                            type: 'asset',
                            content: {
                                title: 'Original',
                                description: null,
                                type: '3dtiles',
                                download_url: '/api/v2/assets/12/download'
                            }
                        },
                        link_type: 'uploaded',
                        mime: '',
                        name: 'tileset',
                        url: '/path'
                    },
                    {
                        extension: '3dtiles',
                        extras: {
                            type: 'asset',
                            content: {
                                title: null,
                                description: null,
                                type: '3dtiles',
                                download_url: '/api/v2/assets/12/download'
                            }
                        },
                        link_type: 'uploaded',
                        mime: '',
                        name: 'tileset',
                        url: '/path'
                    },
                    {
                        extension: 'xml',
                        link_type: 'metadata',
                        mime: 'text/xml',
                        name: 'ISO',
                        url: '/path'
                    }
                ]
            });
    });
    it('getResourceAdditionalProperties - return empty state flag if no assets', () => {
        expect(getResourceAdditionalProperties({
            pk: 1,
            links: [{}]
        }))
            .toEqual({pk: 1, links: [{}], assets: [{_showEmptyState: true}]});
    });
    describe('getDimensions', () => {
        it('should return empty array if no links and has_time is false', () => {
            const result = getDimensions();
            expect(result).toEqual([]);
        });

        it('should return dimensions with time if has_time is true and WMTS link is present', () => {
            const links = [{ link_type: 'OGC:WMTS', url: 'http://example.com/wmts' }];
            const result = getDimensions({ links, has_time: true });
            expect(result).toEqual([{
                name: 'time',
                source: {
                    type: 'multidim-extension',
                    url: 'http://example.com/wmts'
                }
            }]);
        });

        it('should return dimensions with time if has_time is true and only WMS link is present', () => {
            const links = [{ link_type: 'OGC:WMS', url: 'http://example.com/geoserver/wms' }];
            const result = getDimensions({ links, has_time: true });
            expect(result).toEqual([{
                name: 'time',
                source: {
                    type: 'multidim-extension',
                    url: 'http://example.com/geoserver/gwc/service/wmts'
                }
            }]);
        });

        it('should return empty array if has_time is false', () => {
            const links = [{ link_type: 'OGC:WMTS', url: 'http://example.com/wmts' }];
            const result = getDimensions({ links, has_time: false });
            expect(result).toEqual([]);
        });

        it('should return default url if no matching link types are found', () => {
            const links = [{ link_type: 'OGC:OTHER', url: 'http://example.com/other' }];
            const result = getDimensions({ links, has_time: true });
            expect(result).toEqual([{
                name: 'time',
                source: {
                    type: 'multidim-extension',
                    url: '/geoserver/gwc/service/wmts'
                }
            }]);
        });
    });
    it('canManageResourcePublishing', () => {
        expect(canManageResourcePublishing({ perms: ['publish_resourcebase'] })).toBeTruthy();

        expect(canManageResourcePublishing({ perms: ['feature_resourcebase'] })).toBeTruthy();

        expect(canManageResourcePublishing({ perms: ['change_resourcebase'] })).toBeTruthy();

        expect(canManageResourcePublishing({ perms: ['publish_resourcebase', 'feature_resourcebase', 'change_resourcebase'] })).toBeTruthy();

        expect(canManageResourcePublishing({ perms: ['view_resourcebase', 'publish_resourcebase', 'download_resourcebase'] })).toBeTruthy();

        expect(canManageResourcePublishing({ perms: ['view_resourcebase'] })).toBeFalsy();

        expect(canManageResourcePublishing({ perms: [] })).toBeFalsy();

        expect(canManageResourcePublishing({})).toBeFalsy();

        expect(canManageResourcePublishing(undefined)).toBeFalsy();

        expect(canManageResourcePublishing(null)).toBeFalsy();
    });
    it('canManageResourceOptions', () => {
        expect(canManageResourceOptions({ perms: ['change_resourcebase'] })).toBeTruthy();

        expect(canManageResourceOptions({ perms: ['approve_resourcebase'] })).toBeTruthy();

        expect(canManageResourceOptions({ perms: ['change_resourcebase', 'approve_resourcebase'] })).toBeTruthy();

        expect(canManageResourceOptions({ perms: ['view_resourcebase', 'change_resourcebase', 'download_resourcebase'] })).toBeTruthy();

        expect(canManageResourceOptions({ perms: ['view_resourcebase'] })).toBeFalsy();

        expect(canManageResourceOptions({ perms: ['publish_resourcebase', 'feature_resourcebase'] })).toBeFalsy();

        expect(canManageResourceOptions({ perms: [] })).toBeFalsy();

        expect(canManageResourceOptions({})).toBeFalsy();

        expect(canManageResourceOptions(undefined)).toBeFalsy();

        expect(canManageResourceOptions(null)).toBeFalsy();
    });
    it('canManageResourceSettings', () => {
        expect(canManageResourceSettings({ perms: ['change_resourcebase'] })).toBeTruthy();
        expect(canManageResourceSettings({ perms: ['change_resourcebase', 'view_resourcebase'] })).toBeTruthy();
        expect(canManageResourceSettings({ perms: ['approve_resourcebase', 'publish_resourcebase'] })).toBeTruthy();
        expect(canManageResourceSettings({ perms: ['approve_resourcebase', 'feature_resourcebase'] })).toBeTruthy();
        expect(canManageResourceSettings({ perms: ['approve_resourcebase', 'change_resourcebase'] })).toBeTruthy();
        expect(canManageResourceSettings({ perms: ['publish_resourcebase', 'change_resourcebase'] })).toBeTruthy();

        expect(canManageResourceSettings({ perms: ['view_resourcebase'] })).toBeFalsy();
        expect(canManageResourceSettings({ perms: [] })).toBeFalsy();
        expect(canManageResourceSettings({})).toBeFalsy();
        expect(canManageResourceSettings(undefined)).toBeFalsy();
        expect(canManageResourceSettings(null)).toBeFalsy();
    });
    it('canAccessPermissions', () => {
        expect(canAccessPermissions({ perms: ['change_resourcebase_permissions'] })).toBeTruthy();
        expect(canAccessPermissions({ perms: ['view_resourcebase'] })).toBeFalsy();
    });
    it('formatResourceLinkUrl', () => {
        expect(formatResourceLinkUrl({ uuid: '123' })).toContain('/catalogue/uuid/123');
        expect(formatResourceLinkUrl({ pk: '123' })).toNotContain('/catalogue/uuid/123');
    });
    describe('getResourceStatuses', () => {
        it('pending approval item is configured with dataMsId', () => {
            const { items, isPending } = getResourceStatuses({ is_approved: false, is_published: false });
            expect(isPending).toBe(true);
            expect(items.length).toBe(1);
            expect(items[0].tooltipId).toBe('gnviewer.pendingApproval');
            expect(items[0].dataMsId).toBe('resource-status-pending');
            expect(items[0]['data-ms-id']).toBe(undefined);
        });
        it('pending publish item is configured with dataMsId', () => {
            const { items } = getResourceStatuses({ is_approved: true, is_published: false });
            expect(items.length).toBe(1);
            expect(items[0].tooltipId).toBe('gnviewer.pendingPublish');
            expect(items[0].dataMsId).toBe('resource-status-pending');
        });
        it('published resource has no pending item', () => {
            const { items, isPending } = getResourceStatuses({ is_approved: true, is_published: true });
            expect(isPending).toBe(false);
            expect(items).toEqual([]);
        });
    });
    describe('canEditMap', () => {
        it('existing map with edit permission', () => {
            const gnresourceState = {
                type: ResourceTypes.MAP,
                data: {
                    perms: ['view_resourcebase', 'change_resourcebase']
                },
                isNew: false
            };
            const result = canEditMap(gnresourceState, { isNewCheck: false });
            expect(result).toBeTruthy();
        });
        it('new map without edit permission but marked as new', () => {
            const gnresourceState = {
                type: ResourceTypes.MAP,
                data: {
                    perms: ['view_resourcebase']
                },
                isNew: true
            };
            const result = canEditMap(gnresourceState, { isNewCheck: true });
            expect(result).toBeTruthy();
        });
        it('map without edit permission and not new', () => {
            const gnresourceState = {
                type: ResourceTypes.MAP,
                data: {
                    perms: ['view_resourcebase']
                },
                isNew: false
            };
            const result = canEditMap(gnresourceState, { isNewCheck: false });
            expect(result).toBeFalsy();
        });
        it('non map type should not be editable when only MAP is allowed', () => {
            const gnresourceState = {
                type: ResourceTypes.DATASET,
                data: {
                    perms: ['change_resourcebase']
                },
                isNew: true
            };
            const result = canEditMap(gnresourceState, { isNewCheck: true });
            expect(result).toBeFalsy();
        });
        it('dataset should be editable when included in resourceType and has edit permission', () => {
            const gnresourceState = {
                type: ResourceTypes.DATASET,
                data: {
                    perms: ['view_resourcebase', 'change_resourcebase']
                },
                isNew: false
            };
            const result = canEditMap(gnresourceState, { isNewCheck: false, resourceTypes: [ResourceTypes.MAP, ResourceTypes.DATASET] });
            expect(result).toBeTruthy();
        });
        it('new dataset without edit permission but marked as new and included in resourceType', () => {
            const gnresourceState = {
                type: ResourceTypes.DATASET,
                data: {
                    perms: ['view_resourcebase']
                },
                isNew: true
            };
            const result = canEditMap(gnresourceState, { isNewCheck: true, resourceTypes: [ResourceTypes.MAP, ResourceTypes.DATASET] });
            expect(result).toBeTruthy();
        });
        it('dataset with title in multilanguage', () => {
            let supportedLocales = {
                "en": {
                    code: "en-US",
                    description: "English"
                },
                "it": {
                    code: "it-IT",
                    description: "Italiano"
                },
                "fr": {
                    code: "fr-FR",
                    description: "Français"
                }
            };
            setSupportedLocales(supportedLocales);
            const newLayer = resourceToLayerConfig({
                alternate: 'geonode:layer_numtilangue',
                title: 'Default title',
                title_en: 'Layer title',
                title_it: 'Titolo del layer',
                title_fr: 'Titre de la couche',
                perms: [],
                pk: 1
            });
            expect(newLayer.title).toEqual({
                'en-US': 'Layer title',
                'it-IT': 'Titolo del layer',
                'fr-FR': 'Titre de la couche',
                'default': 'Default title'
            });
        });
    });
    describe('alternate is propagated through extendedParams', () => {
        // parseDevHostname references __DEVTOOLS__ (a webpack DefinePlugin global
        // not declared in the karma test config); the 3dtiles/cog/flatgeobuf
        // branches call it, so define it here to avoid ReferenceError
        let prevDevtools;
        before(() => {
            prevDevtools = window.__DEVTOOLS__;
            window.__DEVTOOLS__ = false;
        });
        after(() => {
            window.__DEVTOOLS__ = prevDevtools;
        });

        it('resourceToLayerConfig (default WMS) includes alternate in extendedParams', () => {
            const newLayer = resourceToLayerConfig({
                alternate: 'geonode:layer_name',
                links: [{
                    extension: 'html',
                    link_type: 'OGC:WMS',
                    name: 'OGC WMS Service',
                    mime: 'text/html',
                    url: '/geoserver/wms'
                }],
                title: 'Layer title',
                perms: [],
                pk: 1
            });
            expect(newLayer.extendedParams).toEqual({ pk: 1, alternate: 'geonode:layer_name' });
        });

        it('resourceToLayerConfig (3dtiles) includes alternate in extendedParams', () => {
            const newLayer = resourceToLayerConfig({
                alternate: 'geonode:tileset',
                subtype: '3dtiles',
                links: [{ extension: '3dtiles', url: '/tileset.json' }],
                title: 'Tileset',
                perms: [],
                pk: 2
            });
            expect(newLayer.extendedParams).toEqual({ pk: 2, alternate: 'geonode:tileset' });
        });

        it('resourceToLayerConfig (cog) includes alternate in extendedParams', () => {
            const newLayer = resourceToLayerConfig({
                alternate: 'geonode:cog_layer',
                subtype: 'cog',
                links: [{ extension: 'cog', url: '/raster.tif' }],
                title: 'COG',
                perms: [],
                pk: 3
            });
            expect(newLayer.extendedParams).toEqual({ pk: 3, alternate: 'geonode:cog_layer' });
        });

        it('resourceToLayerConfig (flatgeobuf) includes alternate in extendedParams', () => {
            const newLayer = resourceToLayerConfig({
                alternate: 'geonode:fgb_layer',
                subtype: 'flatgeobuf',
                attribute_set: [],
                links: [{ extension: 'flatgeobuf', url: '/data.fgb' }],
                title: 'FGB',
                perms: [],
                pk: 4
            });
            expect(newLayer.extendedParams).toEqual({ pk: 4, alternate: 'geonode:fgb_layer' });
        });

        it('resourceToLayerConfig (arcgis) includes alternate in extendedParams', () => {
            const newLayer = resourceToLayerConfig({
                alternate: 'remoteWorkspace:1',
                title: 'Layer title',
                perms: [],
                links: [{
                    extension: 'html',
                    link_type: 'image',
                    mime: 'text/html',
                    name: 'ArcGIS REST ImageServer',
                    url: '/MapServer'
                }],
                pk: 5,
                ptype: 'gxp_arcrestsource'
            });
            expect(newLayer.extendedParams).toEqual({ pk: 5, alternate: 'remoteWorkspace:1' });
        });

        it('getGeoNodeMapLayers prefers extendedParams.alternate over layer.name', () => {
            const data = {
                map: {
                    layers: [{
                        id: '03',
                        type: 'wms',
                        name: 'fallback:name',
                        extendedParams: { pk: 1, alternate: 'geonode:from_alternate', mapLayer: { pk: 10 } }
                    }]
                }
            };
            const mapLayers = getGeoNodeMapLayers(data);
            expect(mapLayers.length).toBe(1);
            expect(mapLayers[0].name).toBe('geonode:from_alternate');
        });

        it('getGeoNodeMapLayers falls back to layer.name when extendedParams.alternate is missing', () => {
            const data = {
                map: {
                    layers: [{
                        id: '03',
                        type: 'wms',
                        name: 'fallback:name',
                        extendedParams: { pk: 1 }
                    }]
                }
            };
            const mapLayers = getGeoNodeMapLayers(data);
            expect(mapLayers[0].name).toBe('fallback:name');
        });

        it('toMapStoreMapConfig sets alternate from mapLayer.dataset.alternate (preferred)', () => {
            const resource = {
                maplayers: [{
                    pk: 10,
                    extra_params: { msId: '03' },
                    dataset: { pk: 1, alternate: 'dataset:alternate' }
                }],
                data: {
                    map: {
                        layers: [{
                            id: '03',
                            type: 'wms',
                            name: 'layer:name',
                            extendedParams: { pk: 1, alternate: 'stale:alternate', mapLayer: { pk: 10 } }
                        }]
                    }
                }
            };
            const result = toMapStoreMapConfig(resource, { map: { layers: [] } });
            expect(result.map.layers[0].extendedParams.alternate).toBe('dataset:alternate');
        });

        it('toMapStoreMapConfig falls back to layer.extendedParams.alternate when dataset.alternate is missing', () => {
            const resource = {
                maplayers: [{
                    pk: 10,
                    extra_params: { msId: '03' },
                    dataset: { pk: 1 }
                }],
                data: {
                    map: {
                        layers: [{
                            id: '03',
                            type: 'wms',
                            name: 'layer:name',
                            extendedParams: { pk: 1, alternate: 'stored:alternate', mapLayer: { pk: 10 } }
                        }]
                    }
                }
            };
            const result = toMapStoreMapConfig(resource, { map: { layers: [] } });
            expect(result.map.layers[0].extendedParams.alternate).toBe('stored:alternate');
        });

        it('toMapStoreMapConfig falls back to layer.name when neither alternate is available', () => {
            const resource = {
                maplayers: [{
                    pk: 10,
                    extra_params: { msId: '03' },
                    dataset: { pk: 1 }
                }],
                data: {
                    map: {
                        layers: [{
                            id: '03',
                            type: 'wms',
                            name: 'layer:name',
                            extendedParams: { pk: 1, mapLayer: { pk: 10 } }
                        }]
                    }
                }
            };
            const result = toMapStoreMapConfig(resource, { map: { layers: [] } });
            expect(result.map.layers[0].extendedParams.alternate).toBe('layer:name');
        });

        it('round-trip via toGeoNodeMapConfig → toMapStoreMapConfig preserves alternate', () => {
            const data = {
                map: {
                    layers: [{
                        id: '03',
                        type: 'wms',
                        name: 'layer:name',
                        style: 'geonode:style',
                        extendedParams: { pk: 1, alternate: 'geonode:roundtrip', mapLayer: { pk: 10 } }
                    }]
                }
            };
            const saved = toGeoNodeMapConfig(data);
            // maplayer.name should come from extendedParams.alternate
            expect(saved.maplayers[0].name).toBe('geonode:roundtrip');
            const resource = {
                ...saved,
                maplayers: saved.maplayers.map(ml => ({ ...ml, dataset: { pk: 1, alternate: 'geonode:roundtrip' } }))
            };
            const reloaded = toMapStoreMapConfig(resource, { map: { layers: [] } });
            expect(reloaded.map.layers[0].extendedParams.alternate).toBe('geonode:roundtrip');
        });
    });
    it('parseCatalogResource should provide viewer url for document with only view permission', () => {
        const prevDevtools = window.__DEVTOOLS__;
        window.__DEVTOOLS__ = false;
        const resource = {
            pk: 1,
            title: 'Document',
            resource_type: 'document',
            extension: 'pdf',
            detail_url: '/catalogue/#/document/1',
            embed_url: '/documents/1/embed',
            perms: ['view_resourcebase']
        };
        const { info } = parseCatalogResource(resource)['@extras'];
        expect(info.viewerUrl).toBe('/catalogue/#/document/1');
        expect(info.viewerPath).toBe('/document/1');
        expect(info.embedUrl).toBeFalsy();
        const noPermsInfo = parseCatalogResource({ ...resource, perms: [] })['@extras'].info;
        expect(noPermsInfo.viewerUrl).toBeFalsy();
        window.__DEVTOOLS__ = prevDevtools;
    });
});
