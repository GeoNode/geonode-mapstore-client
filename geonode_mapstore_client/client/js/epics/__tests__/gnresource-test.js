/*
 * Copyright 2022, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import MockAdapter from 'axios-mock-adapter';
import axios from '@mapstore/framework/libs/ajax';
import { testEpic, addTimeoutEpic, TEST_TIMEOUT } from '@mapstore/framework/epics/__tests__/epicTestUtils';
import {
    gnViewerSetNewResourceThumbnail,
    closeInfoPanelOnMapClick,
    closeDatasetCatalogPanel,
    closeResourceDetailsOnMapInfoOpen,
    gnUpdateResourceExtent,
    gnUpdateBackgroundEditEpic,
    gnUpdateEditProjectionEpic,
    gnRequestDatasetTimeSeries
} from '@js/epics/gnresource';
import { SAVE_SUCCESS } from '@mapstore/framework/actions/featuregrid';
import {
    setResourceThumbnail,
    UPDATE_RESOURCE_PROPERTIES,
    UPDATE_SINGLE_RESOURCE,
    UPDATE_RESOURCE_EXTENT_LOADING,
    updateResourceExtent,
    requestDatasetTimeSeries,
    setResource,
    LOADING_DATASET_TIMESERIES,
    SET_DATASET_TIMESERIES
} from '@js/actions/gnresource';
import { clickOnMap } from '@mapstore/framework/actions/map';
import { SET_CONTROL_PROPERTY } from '@mapstore/framework/actions/controls';
import { CATALOG_CLOSE } from '@mapstore/framework/actions/catalog';
import {
    SHOW_NOTIFICATION
} from '@mapstore/framework/actions/notifications';
import { newMapInfoRequest } from '@mapstore/framework/actions/mapInfo';
import { SET_SHOW_DETAILS } from '@mapstore/framework/plugins/ResourcesCatalog/actions/resources';
import { CREATE_BACKGROUNDS_LIST } from '@mapstore/framework/actions/backgroundselector';
import { MAP_CONFIG_LOADED } from '@mapstore/framework/actions/config';

let mockAxios;

describe('gnresource epics', () => {
    beforeEach(done => {
        global.__DEVTOOLS__ = true;
        mockAxios = new MockAdapter(axios);
        setTimeout(done);
    });
    afterEach(done => {
        delete global.__DEVTOOLS__;
        mockAxios.restore();
        setTimeout(done);
    });

    it('should apply new resource thumbnail', (done) => {
        const NUM_ACTIONS = 3;
        const pk = 1;
        const testState = {
            gnresource: {
                id: pk,
                data: {
                    'title': 'Map',
                    'thumbnail_url': 'thumbnail.jpeg'
                }
            }
        };
        mockAxios.onPut(new RegExp(`resources/${pk}/set_thumbnail`))
            .reply(() => [200, { thumbnail_url: 'test_url' }]);

        testEpic(
            gnViewerSetNewResourceThumbnail,
            NUM_ACTIONS,
            setResourceThumbnail(),
            (actions) => {
                try {
                    expect(actions.map(({ type }) => type))
                        .toEqual([
                            UPDATE_RESOURCE_PROPERTIES,
                            UPDATE_SINGLE_RESOURCE,
                            SHOW_NOTIFICATION
                        ]);
                } catch (e) {
                    done(e);
                }
                done();
            },
            testState
        );
    });
    it('should remove resource thumbnail', (done) => {
        const NUM_ACTIONS = 3;
        const pk = 1;
        const testState = {
            gnresource: {
                id: pk,
                data: {
                    'title': 'Map'
                }
            }
        };
        mockAxios.onPost(new RegExp(`resources/${pk}/delete_thumbnail`))
            .reply(() => [200, { thumbnail_url: undefined }]);

        testEpic(
            gnViewerSetNewResourceThumbnail,
            NUM_ACTIONS,
            setResourceThumbnail(),
            (actions) => {
                try {
                    expect(actions.map(({ type }) => type))
                        .toEqual([
                            UPDATE_RESOURCE_PROPERTIES,
                            UPDATE_SINGLE_RESOURCE,
                            SHOW_NOTIFICATION
                        ]);
                } catch (e) {
                    done(e);
                }
                done();
            },
            testState
        );
    });

    it('should close share panels on map click', (done) => {
        const NUM_ACTIONS = 1;
        const testState = {
            controls: {
                rightOverlay: {
                    enabled: 'Share'
                }
            }
        };

        testEpic(closeInfoPanelOnMapClick,
            NUM_ACTIONS,
            clickOnMap(),
            (actions) => {
                try {
                    expect(actions.map(({ type }) => type))
                        .toEqual([
                            SET_CONTROL_PROPERTY
                        ]);
                } catch (e) {
                    done(e);
                }
                done();
            },
            testState
        );

    });

    it('should close info panel on map click', (done) => {
        const NUM_ACTIONS = 1;
        const testState = {
            controls: {
                rightOverlay: {
                    enabled: 'Share'
                }
            }
        };

        testEpic(closeInfoPanelOnMapClick,
            NUM_ACTIONS,
            clickOnMap(),
            (actions) => {
                try {
                    expect(actions.map(({ type }) => type))
                        .toEqual([
                            SET_CONTROL_PROPERTY
                        ]);
                } catch (e) {
                    done(e);
                }
                done();
            },
            testState
        );

    });
    it('close dataset panels on map info panel open', (done) => {
        const NUM_ACTIONS = 1;
        const testState = {
            context: {
                currentContext: {
                    plugins: {
                        desktop: [
                            {name: "Identify"}
                        ]
                    }
                }
            },
            mapInfo: {
                requests: ["something"]
            },
            controls: {
                metadataexplorer: {
                    enabled: true
                }
            }
        };

        testEpic(closeDatasetCatalogPanel,
            NUM_ACTIONS,
            newMapInfoRequest(),
            (actions) => {
                try {
                    expect(actions.length).toBe(1);
                    expect(actions[0].type).toBe(CATALOG_CLOSE);
                } catch (e) {
                    done(e);
                }
                done();
            },
            testState
        );

    });
    it('close resource details panels on map info panel open', (done) => {
        const NUM_ACTIONS = 1;
        const testState = {
            context: {
                currentContext: {
                    plugins: {
                        desktop: [
                            {name: "Identify"}
                        ]
                    }
                }
            },
            mapInfo: {
                requests: ["something"]
            },
            resources: {
                showDetails: true
            }
        };

        testEpic(closeResourceDetailsOnMapInfoOpen,
            NUM_ACTIONS,
            newMapInfoRequest(),
            (actions) => {
                try {
                    expect(actions.length).toBe(1);
                    expect(actions[0].type).toBe(SET_SHOW_DETAILS);
                    expect(actions[0].show).toBe(false);
                } catch (e) {
                    done(e);
                }
                done();
            },
            testState
        );

    });

    it('should update resource extent on UPDATE_RESOURCE_EXTENT action', (done) => {
        const NUM_ACTIONS = 3;
        const pk = 1;
        const testState = {
            gnresource: {
                data: {
                    pk: pk,
                    'title': 'Map'
                }
            }
        };
        mockAxios.onPut(new RegExp(`datasets/${pk}/bbox_recalc`))
            .reply(() => [200, { success: true }]);

        testEpic(
            gnUpdateResourceExtent,
            NUM_ACTIONS,
            updateResourceExtent(),
            (actions) => {
                try {
                    expect(actions.map(({ type }) => type))
                        .toEqual([
                            UPDATE_RESOURCE_EXTENT_LOADING,
                            UPDATE_RESOURCE_EXTENT_LOADING,
                            SHOW_NOTIFICATION
                        ]);
                    expect(actions[0].loading).toBe(true);
                    expect(actions[1].loading).toBe(false);
                } catch (e) {
                    done(e);
                }
                done();
            },
            testState
        );
    });

    it('should update resource extent on SAVE_SUCCESS without notification', (done) => {
        const NUM_ACTIONS = 2;
        const pk = 1;
        const testState = {
            gnresource: {
                data: {
                    pk: pk,
                    'title': 'Map'
                }
            }
        };
        mockAxios.onPut(new RegExp(`datasets/${pk}/bbox_recalc`))
            .reply(() => [200, { success: true }]);

        testEpic(
            gnUpdateResourceExtent,
            NUM_ACTIONS,
            { type: SAVE_SUCCESS },
            (actions) => {
                try {
                    expect(actions.map(({ type }) => type))
                        .toEqual([
                            UPDATE_RESOURCE_EXTENT_LOADING,
                            UPDATE_RESOURCE_EXTENT_LOADING
                        ]);
                    expect(actions[0].loading).toBe(true);
                    expect(actions[1].loading).toBe(false);
                } catch (e) {
                    done(e);
                }
                done();
            },
            testState
        );
    });

    it('should set canEdit true for MAP resource with change_resourcebase permission', (done) => {
        const NUM_ACTIONS = 1;
        const testState = {
            gnresource: {
                type: "map",
                data: {
                    pk: 1,
                    title: 'Test Map',
                    perms: ['view_resourcebase', 'change_resourcebase']
                }
            }
        };

        testEpic(
            gnUpdateBackgroundEditEpic,
            NUM_ACTIONS,
            { type: CREATE_BACKGROUNDS_LIST },
            (actions) => {
                try {
                    expect(actions.length).toBe(1);
                    expect(actions[0].resource.canEdit).toBe(true);
                } catch (e) {
                    done(e);
                }
                done();
            },
            testState
        );
    });
    it('should set canEdit projection false for MAP resource without change_resourcebase permission', (done) => {
        const NUM_ACTIONS = 1;
        const testState = {
            gnresource: {
                type: "map",
                data: {
                    pk: 1,
                    title: 'Test Map',
                    perms: ['view_resourcebase']
                }
            }
        };

        testEpic(
            gnUpdateEditProjectionEpic,
            NUM_ACTIONS,
            { type: MAP_CONFIG_LOADED },
            (actions) => {
                try {
                    expect(actions.length).toBe(1);
                    expect(actions[0].canEdit).toBe(false);
                } catch (e) {
                    done(e);
                }
                done();
            },
            testState
        );
    });
    it('should fetch dataset timeseries lazily on REQUEST_DATASET_TIMESERIES', (done) => {
        const pk = 10;
        const timeseries = { supports_time: true, enabled: false };
        mockAxios.onGet(new RegExp(`datasets/${pk}/timeseries`)).reply(200, timeseries);

        testEpic(
            gnRequestDatasetTimeSeries,
            2,
            requestDatasetTimeSeries(pk),
            (actions) => {
                try {
                    expect(actions.map(({ type }) => type)).toEqual([
                        LOADING_DATASET_TIMESERIES,
                        SET_DATASET_TIMESERIES
                    ]);
                    expect(actions[0].loading).toBe(true);
                    expect(actions[1].timeseries).toEqual(timeseries);
                    expect(actions[1].pk).toBe(pk);
                    done();
                } catch (e) {
                    done(e);
                }
            },
            { gnresource: {} }
        );
    });
    it('should cancel in-flight timeseries fetch when switching to another resource', (done) => {
        const pk = 10;
        mockAxios.onGet(new RegExp(`datasets/${pk}/timeseries`)).reply(() =>
            new Promise((resolve) => setTimeout(() => resolve([200, { supports_time: true, enabled: true }]), 20))
        );

        testEpic(
            addTimeoutEpic(gnRequestDatasetTimeSeries, 80),
            2,
            [requestDatasetTimeSeries(pk), setResource({ pk: 20, title: 'Other' })],
            (actions) => {
                try {
                    expect(actions.map(({ type }) => type)).toEqual([
                        LOADING_DATASET_TIMESERIES,
                        TEST_TIMEOUT
                    ]);
                    done();
                } catch (e) {
                    done(e);
                }
            },
            { gnresource: { data: { pk } } }
        );
    });
    it('should skip timeseries fetch when already loaded or loading', (done) => {
        testEpic(
            gnRequestDatasetTimeSeries,
            0,
            requestDatasetTimeSeries(10),
            () => {
                try {
                    expect(mockAxios.history.get.length).toBe(0);
                    done();
                } catch (e) {
                    done(e);
                }
            },
            { gnresource: { data: { timeseries: { supports_time: false } } } }
        );
    });
    it('should notify and clear timeseries on REQUEST_DATASET_TIMESERIES error', (done) => {
        const pk = 10;
        mockAxios.onGet(new RegExp(`datasets/${pk}/timeseries`)).reply(404, { detail: 'Not found' });

        testEpic(
            gnRequestDatasetTimeSeries,
            3,
            requestDatasetTimeSeries(pk),
            (actions) => {
                try {
                    expect(actions.map(({ type }) => type)).toEqual([
                        LOADING_DATASET_TIMESERIES,
                        SET_DATASET_TIMESERIES,
                        SHOW_NOTIFICATION
                    ]);
                    expect(actions[1].timeseries).toBe(null);
                    expect(actions[1].pk).toBe(pk);
                    expect(actions[2].level).toBe('warning');
                    done();
                } catch (e) {
                    done(e);
                }
            },
            { gnresource: {} }
        );
    });
});
