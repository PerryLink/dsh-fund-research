/**
 * JSON schema for the bounded {@link FundHeadline} attached to tool results.
 * Kept in the author-facing `ValueSchemaSpec` form so `defineTool` compiles it
 * into both the runtime validator and the inferred TypeScript value type.
 * @module dsh-fund-research/tools/headline-schema
 */
/** Bounded structured snapshot headline used by tool results. */
export declare const FUND_HEADLINE_SCHEMA: {
    readonly type: "object";
    readonly properties: {
        readonly code: {
            readonly type: "string";
            readonly required: true;
        };
        readonly name: {
            readonly type: "string";
            readonly required: true;
        };
        readonly asOfDate: {
            readonly required: true;
            readonly oneOf: readonly [{
                readonly type: "string";
            }, {
                readonly type: "null";
            }];
        };
        readonly latestNav: {
            readonly type: "number";
            readonly required: true;
        };
        readonly latestDate: {
            readonly type: "string";
            readonly required: true;
        };
        readonly windows: {
            readonly type: "array";
            readonly items: {
                readonly type: "object";
                readonly properties: {
                    readonly label: {
                        readonly type: "string";
                        readonly required: true;
                    };
                    readonly periodReturnPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly annualizedReturnPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly volatilityPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly maxDrawdownPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly sharpe: {
                        readonly type: "number";
                        readonly required: true;
                    };
                };
                readonly additionalProperties: false;
            };
            readonly required: true;
        };
        readonly holdings: {
            readonly oneOf: readonly [{
                readonly type: "object";
                readonly properties: {
                    readonly top3Pct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly top10Pct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly hhi: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly top: {
                        readonly type: "array";
                        readonly items: {
                            readonly type: "object";
                            readonly properties: {
                                readonly code: {
                                    readonly type: "string";
                                    readonly required: true;
                                };
                                readonly name: {
                                    readonly type: "string";
                                    readonly required: true;
                                };
                                readonly navPct: {
                                    readonly type: "number";
                                    readonly required: true;
                                };
                            };
                            readonly additionalProperties: false;
                        };
                        readonly required: true;
                    };
                };
                readonly additionalProperties: false;
            }, {
                readonly type: "null";
            }];
            readonly required: true;
        };
        readonly style: {
            readonly oneOf: readonly [{
                readonly type: "object";
                readonly properties: {
                    readonly sizeDistribution: {
                        readonly type: "array";
                        readonly items: {
                            readonly type: "object";
                            readonly properties: {
                                readonly label: {
                                    readonly type: "string";
                                    readonly required: true;
                                };
                                readonly pct: {
                                    readonly type: "number";
                                    readonly required: true;
                                };
                            };
                            readonly additionalProperties: false;
                        };
                        readonly required: true;
                    };
                    readonly valueDistribution: {
                        readonly type: "array";
                        readonly items: {
                            readonly type: "object";
                            readonly properties: {
                                readonly label: {
                                    readonly type: "string";
                                    readonly required: true;
                                };
                                readonly pct: {
                                    readonly type: "number";
                                    readonly required: true;
                                };
                            };
                            readonly additionalProperties: false;
                        };
                        readonly required: true;
                    };
                    readonly coverage: {
                        readonly type: "string";
                        readonly required: true;
                    };
                };
                readonly additionalProperties: false;
            }, {
                readonly type: "null";
            }];
            readonly required: true;
        };
        readonly manager: {
            readonly required: true;
            readonly type: "object";
            readonly properties: {
                readonly name: {
                    readonly type: "string";
                    readonly required: true;
                };
                readonly tenureStart: {
                    readonly required: true;
                    readonly oneOf: readonly [{
                        readonly type: "string";
                    }, {
                        readonly type: "null";
                    }];
                };
                readonly tenureReturnPct: {
                    readonly required: true;
                    readonly oneOf: readonly [{
                        readonly type: "number";
                    }, {
                        readonly type: "null";
                    }];
                };
                readonly managedFundCount: {
                    readonly required: true;
                    readonly oneOf: readonly [{
                        readonly type: "integer";
                    }, {
                        readonly type: "null";
                    }];
                };
                readonly beatPeerCount: {
                    readonly required: true;
                    readonly oneOf: readonly [{
                        readonly type: "integer";
                    }, {
                        readonly type: "null";
                    }];
                };
            };
            readonly additionalProperties: false;
        };
        readonly benchmark: {
            readonly type: "array";
            readonly items: {
                readonly type: "object";
                readonly properties: {
                    readonly label: {
                        readonly type: "string";
                        readonly required: true;
                    };
                    readonly valuePct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly fundPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly excessPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                };
                readonly additionalProperties: false;
            };
            readonly required: true;
        };
        readonly latestScaleYi: {
            readonly required: true;
            readonly oneOf: readonly [{
                readonly type: "number";
            }, {
                readonly type: "null";
            }];
        };
        readonly assetAllocation: {
            readonly oneOf: readonly [{
                readonly type: "object";
                readonly properties: {
                    readonly date: {
                        readonly type: "string";
                        readonly required: true;
                    };
                    readonly stockPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly bondPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly cashPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                };
                readonly additionalProperties: false;
            }, {
                readonly type: "null";
            }];
            readonly required: true;
        };
        readonly sparkline: {
            readonly type: "array";
            readonly items: {
                readonly type: "object";
                readonly properties: {
                    readonly t: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly nav: {
                        readonly type: "number";
                        readonly required: true;
                    };
                };
                readonly additionalProperties: false;
            };
            readonly required: true;
        };
    };
    readonly additionalProperties: false;
};
/** Required or nullable form of the headline schema for outer result objects. */
export declare const nullableHeadlineSchema: {
    readonly oneOf: readonly [{
        readonly type: "object";
        readonly properties: {
            readonly code: {
                readonly type: "string";
                readonly required: true;
            };
            readonly name: {
                readonly type: "string";
                readonly required: true;
            };
            readonly asOfDate: {
                readonly required: true;
                readonly oneOf: readonly [{
                    readonly type: "string";
                }, {
                    readonly type: "null";
                }];
            };
            readonly latestNav: {
                readonly type: "number";
                readonly required: true;
            };
            readonly latestDate: {
                readonly type: "string";
                readonly required: true;
            };
            readonly windows: {
                readonly type: "array";
                readonly items: {
                    readonly type: "object";
                    readonly properties: {
                        readonly label: {
                            readonly type: "string";
                            readonly required: true;
                        };
                        readonly periodReturnPct: {
                            readonly type: "number";
                            readonly required: true;
                        };
                        readonly annualizedReturnPct: {
                            readonly type: "number";
                            readonly required: true;
                        };
                        readonly volatilityPct: {
                            readonly type: "number";
                            readonly required: true;
                        };
                        readonly maxDrawdownPct: {
                            readonly type: "number";
                            readonly required: true;
                        };
                        readonly sharpe: {
                            readonly type: "number";
                            readonly required: true;
                        };
                    };
                    readonly additionalProperties: false;
                };
                readonly required: true;
            };
            readonly holdings: {
                readonly oneOf: readonly [{
                    readonly type: "object";
                    readonly properties: {
                        readonly top3Pct: {
                            readonly type: "number";
                            readonly required: true;
                        };
                        readonly top10Pct: {
                            readonly type: "number";
                            readonly required: true;
                        };
                        readonly hhi: {
                            readonly type: "number";
                            readonly required: true;
                        };
                        readonly top: {
                            readonly type: "array";
                            readonly items: {
                                readonly type: "object";
                                readonly properties: {
                                    readonly code: {
                                        readonly type: "string";
                                        readonly required: true;
                                    };
                                    readonly name: {
                                        readonly type: "string";
                                        readonly required: true;
                                    };
                                    readonly navPct: {
                                        readonly type: "number";
                                        readonly required: true;
                                    };
                                };
                                readonly additionalProperties: false;
                            };
                            readonly required: true;
                        };
                    };
                    readonly additionalProperties: false;
                }, {
                    readonly type: "null";
                }];
                readonly required: true;
            };
            readonly style: {
                readonly oneOf: readonly [{
                    readonly type: "object";
                    readonly properties: {
                        readonly sizeDistribution: {
                            readonly type: "array";
                            readonly items: {
                                readonly type: "object";
                                readonly properties: {
                                    readonly label: {
                                        readonly type: "string";
                                        readonly required: true;
                                    };
                                    readonly pct: {
                                        readonly type: "number";
                                        readonly required: true;
                                    };
                                };
                                readonly additionalProperties: false;
                            };
                            readonly required: true;
                        };
                        readonly valueDistribution: {
                            readonly type: "array";
                            readonly items: {
                                readonly type: "object";
                                readonly properties: {
                                    readonly label: {
                                        readonly type: "string";
                                        readonly required: true;
                                    };
                                    readonly pct: {
                                        readonly type: "number";
                                        readonly required: true;
                                    };
                                };
                                readonly additionalProperties: false;
                            };
                            readonly required: true;
                        };
                        readonly coverage: {
                            readonly type: "string";
                            readonly required: true;
                        };
                    };
                    readonly additionalProperties: false;
                }, {
                    readonly type: "null";
                }];
                readonly required: true;
            };
            readonly manager: {
                readonly required: true;
                readonly type: "object";
                readonly properties: {
                    readonly name: {
                        readonly type: "string";
                        readonly required: true;
                    };
                    readonly tenureStart: {
                        readonly required: true;
                        readonly oneOf: readonly [{
                            readonly type: "string";
                        }, {
                            readonly type: "null";
                        }];
                    };
                    readonly tenureReturnPct: {
                        readonly required: true;
                        readonly oneOf: readonly [{
                            readonly type: "number";
                        }, {
                            readonly type: "null";
                        }];
                    };
                    readonly managedFundCount: {
                        readonly required: true;
                        readonly oneOf: readonly [{
                            readonly type: "integer";
                        }, {
                            readonly type: "null";
                        }];
                    };
                    readonly beatPeerCount: {
                        readonly required: true;
                        readonly oneOf: readonly [{
                            readonly type: "integer";
                        }, {
                            readonly type: "null";
                        }];
                    };
                };
                readonly additionalProperties: false;
            };
            readonly benchmark: {
                readonly type: "array";
                readonly items: {
                    readonly type: "object";
                    readonly properties: {
                        readonly label: {
                            readonly type: "string";
                            readonly required: true;
                        };
                        readonly valuePct: {
                            readonly type: "number";
                            readonly required: true;
                        };
                        readonly fundPct: {
                            readonly type: "number";
                            readonly required: true;
                        };
                        readonly excessPct: {
                            readonly type: "number";
                            readonly required: true;
                        };
                    };
                    readonly additionalProperties: false;
                };
                readonly required: true;
            };
            readonly latestScaleYi: {
                readonly required: true;
                readonly oneOf: readonly [{
                    readonly type: "number";
                }, {
                    readonly type: "null";
                }];
            };
            readonly assetAllocation: {
                readonly oneOf: readonly [{
                    readonly type: "object";
                    readonly properties: {
                        readonly date: {
                            readonly type: "string";
                            readonly required: true;
                        };
                        readonly stockPct: {
                            readonly type: "number";
                            readonly required: true;
                        };
                        readonly bondPct: {
                            readonly type: "number";
                            readonly required: true;
                        };
                        readonly cashPct: {
                            readonly type: "number";
                            readonly required: true;
                        };
                    };
                    readonly additionalProperties: false;
                }, {
                    readonly type: "null";
                }];
                readonly required: true;
            };
            readonly sparkline: {
                readonly type: "array";
                readonly items: {
                    readonly type: "object";
                    readonly properties: {
                        readonly t: {
                            readonly type: "number";
                            readonly required: true;
                        };
                        readonly nav: {
                            readonly type: "number";
                            readonly required: true;
                        };
                    };
                    readonly additionalProperties: false;
                };
                readonly required: true;
            };
        };
        readonly additionalProperties: false;
    }, {
        readonly type: "null";
    }];
    readonly required: true;
};
/** Required form of the headline schema for outer result objects. */
export declare const requiredHeadlineSchema: {
    readonly required: true;
    readonly type: "object";
    readonly properties: {
        readonly code: {
            readonly type: "string";
            readonly required: true;
        };
        readonly name: {
            readonly type: "string";
            readonly required: true;
        };
        readonly asOfDate: {
            readonly required: true;
            readonly oneOf: readonly [{
                readonly type: "string";
            }, {
                readonly type: "null";
            }];
        };
        readonly latestNav: {
            readonly type: "number";
            readonly required: true;
        };
        readonly latestDate: {
            readonly type: "string";
            readonly required: true;
        };
        readonly windows: {
            readonly type: "array";
            readonly items: {
                readonly type: "object";
                readonly properties: {
                    readonly label: {
                        readonly type: "string";
                        readonly required: true;
                    };
                    readonly periodReturnPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly annualizedReturnPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly volatilityPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly maxDrawdownPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly sharpe: {
                        readonly type: "number";
                        readonly required: true;
                    };
                };
                readonly additionalProperties: false;
            };
            readonly required: true;
        };
        readonly holdings: {
            readonly oneOf: readonly [{
                readonly type: "object";
                readonly properties: {
                    readonly top3Pct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly top10Pct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly hhi: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly top: {
                        readonly type: "array";
                        readonly items: {
                            readonly type: "object";
                            readonly properties: {
                                readonly code: {
                                    readonly type: "string";
                                    readonly required: true;
                                };
                                readonly name: {
                                    readonly type: "string";
                                    readonly required: true;
                                };
                                readonly navPct: {
                                    readonly type: "number";
                                    readonly required: true;
                                };
                            };
                            readonly additionalProperties: false;
                        };
                        readonly required: true;
                    };
                };
                readonly additionalProperties: false;
            }, {
                readonly type: "null";
            }];
            readonly required: true;
        };
        readonly style: {
            readonly oneOf: readonly [{
                readonly type: "object";
                readonly properties: {
                    readonly sizeDistribution: {
                        readonly type: "array";
                        readonly items: {
                            readonly type: "object";
                            readonly properties: {
                                readonly label: {
                                    readonly type: "string";
                                    readonly required: true;
                                };
                                readonly pct: {
                                    readonly type: "number";
                                    readonly required: true;
                                };
                            };
                            readonly additionalProperties: false;
                        };
                        readonly required: true;
                    };
                    readonly valueDistribution: {
                        readonly type: "array";
                        readonly items: {
                            readonly type: "object";
                            readonly properties: {
                                readonly label: {
                                    readonly type: "string";
                                    readonly required: true;
                                };
                                readonly pct: {
                                    readonly type: "number";
                                    readonly required: true;
                                };
                            };
                            readonly additionalProperties: false;
                        };
                        readonly required: true;
                    };
                    readonly coverage: {
                        readonly type: "string";
                        readonly required: true;
                    };
                };
                readonly additionalProperties: false;
            }, {
                readonly type: "null";
            }];
            readonly required: true;
        };
        readonly manager: {
            readonly required: true;
            readonly type: "object";
            readonly properties: {
                readonly name: {
                    readonly type: "string";
                    readonly required: true;
                };
                readonly tenureStart: {
                    readonly required: true;
                    readonly oneOf: readonly [{
                        readonly type: "string";
                    }, {
                        readonly type: "null";
                    }];
                };
                readonly tenureReturnPct: {
                    readonly required: true;
                    readonly oneOf: readonly [{
                        readonly type: "number";
                    }, {
                        readonly type: "null";
                    }];
                };
                readonly managedFundCount: {
                    readonly required: true;
                    readonly oneOf: readonly [{
                        readonly type: "integer";
                    }, {
                        readonly type: "null";
                    }];
                };
                readonly beatPeerCount: {
                    readonly required: true;
                    readonly oneOf: readonly [{
                        readonly type: "integer";
                    }, {
                        readonly type: "null";
                    }];
                };
            };
            readonly additionalProperties: false;
        };
        readonly benchmark: {
            readonly type: "array";
            readonly items: {
                readonly type: "object";
                readonly properties: {
                    readonly label: {
                        readonly type: "string";
                        readonly required: true;
                    };
                    readonly valuePct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly fundPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly excessPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                };
                readonly additionalProperties: false;
            };
            readonly required: true;
        };
        readonly latestScaleYi: {
            readonly required: true;
            readonly oneOf: readonly [{
                readonly type: "number";
            }, {
                readonly type: "null";
            }];
        };
        readonly assetAllocation: {
            readonly oneOf: readonly [{
                readonly type: "object";
                readonly properties: {
                    readonly date: {
                        readonly type: "string";
                        readonly required: true;
                    };
                    readonly stockPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly bondPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly cashPct: {
                        readonly type: "number";
                        readonly required: true;
                    };
                };
                readonly additionalProperties: false;
            }, {
                readonly type: "null";
            }];
            readonly required: true;
        };
        readonly sparkline: {
            readonly type: "array";
            readonly items: {
                readonly type: "object";
                readonly properties: {
                    readonly t: {
                        readonly type: "number";
                        readonly required: true;
                    };
                    readonly nav: {
                        readonly type: "number";
                        readonly required: true;
                    };
                };
                readonly additionalProperties: false;
            };
            readonly required: true;
        };
    };
    readonly additionalProperties: false;
};
//# sourceMappingURL=headline-schema.d.ts.map